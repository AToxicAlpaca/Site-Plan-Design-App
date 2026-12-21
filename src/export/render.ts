import type L from 'leaflet';
import { outline, type Analysis, type ZoneKind } from '../domain/analysis';
import { typeOf } from '../domain/catalog';
import { destination } from '../domain/geo';
import { describeSite } from '../domain/sites';
import type { SitePlan } from '../domain/types';
import { iconSvg } from '../map/icons';
import { tileUrl, type TileSpec } from '../map/imagery';
import type { OverlayView } from '../map/useOverlay';
import { LINE_STYLE, ZONE_LABEL, ZONE_STYLE, zoneLabelText } from '../map/style';

const VOICE = 'Tomorrow, "Arial Narrow", sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const SANS = '"IBM Plex Sans", Arial, sans-serif';

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export interface RenderOptions {
  visibleZones: ZoneKind[];
  showLabels: boolean;
  scale?: number;
  /** The imagery shown on the map, or null to leave it out. */
  tiles: TileSpec | null;
  /** The team's own image, drawn over the imagery. */
  overlay?: OverlayView | null;
}

export interface RenderResult {
  canvas: HTMLCanvasElement;
  /**
   * ok: imagery drawn. blocked: the service didn't allow reading it back. none: the service sent no
   * tiles for this view. excluded: the source's terms don't allow export. off: no imagery asked for.
   */
  imagery: 'ok' | 'blocked' | 'none' | 'excluded' | 'off';
}

/**
 * Draws the current map view, overlays, and a title block into a canvas. Imagery is drawn from the
 * same tile service as the map; if the browser blocks reading it back, the plan is drawn on a
 * plain background instead.
 */
export async function renderPlan(map: L.Map, plan: SitePlan, analysis: Analysis, opts: RenderOptions): Promise<RenderResult> {
  await document.fonts?.ready;
  const s = opts.scale ?? 2;
  const size = map.getSize();
  const titleH = 132;
  const canvas = document.createElement('canvas');
  canvas.width = size.x * s;
  canvas.height = (size.y + titleH) * s;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(s, s);
  ctx.fillStyle = '#141414';
  ctx.fillRect(0, 0, size.x, size.y);

  const tiles = opts.tiles;
  let imagery: RenderResult['imagery'] = !tiles ? 'off' : tiles.exportable ? 'ok' : 'excluded';
  if (tiles && imagery === 'ok') {
    const drawn = await drawTiles(ctx, map, tiles);
    // Reading pixels throws if a tile tainted the canvas.
    try {
      ctx.getImageData(0, 0, 1, 1);
      if (!drawn) imagery = 'none';
    } catch {
      imagery = 'blocked';
    }
    if (imagery === 'blocked') {
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.clearRect(0, 0, size.x, size.y + titleH);
      ctx.fillStyle = '#141414';
      ctx.fillRect(0, 0, size.x, size.y);
    }
  }

  if (opts.overlay) await drawOwnImage(ctx, map, opts.overlay);

  const icons = await loadIcons(plan);
  drawOverlay(ctx, map, plan, analysis, opts, icons);
  drawNorthArrow(ctx, size.x - 40, 48);
  drawTitleBlock(ctx, map, plan, analysis, opts, size, titleH, imagery);
  return { canvas, imagery };
}

type IconSet = Map<string, HTMLImageElement>;
const INKS = ['#ffffff', '#ff453a', '#f2a900'];

async function loadIcons(plan: SitePlan): Promise<IconSet> {
  const set: IconSet = new Map();
  const types = [...new Set(plan.elements.map((e) => e.type))];
  await Promise.all(
    types.flatMap((t) =>
      INKS.map(async (ink) => {
        const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg(t, ink, 16))}`;
        const img = await loadImage(url);
        if (img) set.set(`${t}|${ink}`, img);
      }),
    ),
  );
  return set;
}

/** Draws the tiles under the view and returns how many arrived. */
async function drawTiles(ctx: CanvasRenderingContext2D, map: L.Map, tiles: TileSpec): Promise<number> {
  const zoom = Math.round(map.getZoom());
  const tz = Math.min(zoom, tiles.maxNativeZoom);
  const f = 2 ** (zoom - tz);
  const tile = 256 * f;
  const pb = map.getPixelBounds();
  const min = pb.min!;
  const max = pb.max!;
  const jobs: Promise<boolean>[] = [];
  for (let tx = Math.floor(min.x / tile); tx <= Math.floor(max.x / tile); tx++) {
    for (let ty = Math.floor(min.y / tile); ty <= Math.floor(max.y / tile); ty++) {
      const url = tileUrl(tiles.url, tz, tx, ty);
      jobs.push(
        loadImage(url).then((img) => {
          if (!img) return false;
          ctx.drawImage(img, tx * tile - min.x, ty * tile - min.y, tile, tile);
          return true;
        }),
      );
    }
  }
  const res = await Promise.all(jobs);
  return res.filter(Boolean).length;
}

async function drawOwnImage(ctx: CanvasRenderingContext2D, map: L.Map, o: OverlayView) {
  const img = await loadImage(o.url);
  if (!img) return;
  const [[south, west], [north, east]] = o.bounds;
  const tl = map.latLngToContainerPoint([north, west]);
  const br = map.latLngToContainerPoint([south, east]);
  ctx.save();
  ctx.globalAlpha = o.opacity;
  ctx.drawImage(img, tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  ctx.restore();
}

function halo(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color = '#fff') {
  ctx.font = font;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawOverlay(ctx: CanvasRenderingContext2D, map: L.Map, plan: SitePlan, analysis: Analysis, opts: RenderOptions, icons: IconSet) {
  const pt = (p: { lat: number; lng: number }) => map.latLngToContainerPoint([p.lat, p.lng]);
  // Zones
  for (const z of analysis.zones) {
    if (!opts.visibleZones.includes(z.kind)) continue;
    const st = ZONE_STYLE[z.kind];
    const c = pt(z.centre);
    const top = pt(destination(z.centre, 0, z.radiusM));
    const r = Math.hypot(top.x - c.x, top.y - c.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = st.weight + 2;
    ctx.setLineDash(st.dash.split(' ').map(Number));
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = st.color;
    ctx.lineWidth = st.weight;
    ctx.stroke();
    ctx.restore();
    if (opts.showLabels && r >= 40) {
      const at = pt(destination(z.centre, ZONE_LABEL[z.kind].at, z.radiusM));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      halo(ctx, zoneLabelText(z.kind, z.radiusM), at.x, at.y, `500 11px ${MONO}`, st.color);
    }
  }
  // Elements
  for (const e of plan.elements) {
    const t = typeOf(e.type);
    const flagged = analysis.checks.find((c) => c.elementIds.includes(e.id) && (c.severity === 'warning' || c.severity === 'caution'));
    const ink = flagged?.severity === 'warning' ? '#ff453a' : flagged?.severity === 'caution' ? '#f2a900' : '#ffffff';
    ctx.save();
    if (t.geometry === 'line') {
      const st = LINE_STYLE[e.type] ?? { color: '#fff', weight: 2 };
      const pts = e.points.map(pt);
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = st.weight + 3;
      ctx.stroke();
      ctx.setLineDash(st.dash ? st.dash.split(' ').map(Number) : []);
      ctx.strokeStyle = flagged ? ink : st.color;
      ctx.lineWidth = st.weight;
      ctx.stroke();
    } else {
      const pts = outline(e).map(pt);
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = e.type === 'personnel-area' ? 'rgba(79,195,247,0.2)' : 'rgba(11,11,11,0.35)';
      ctx.fill();
      ctx.setLineDash(e.type === 'vegetation-clear-zone' ? [6, 4] : []);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (['launch-tower', 'lc-launch-pad', 'test-stand', 'blast-deflector'].includes(e.type)) {
        const c = pt(e.points[0]);
        const tip = pt(destination(e.points[0], e.rotation, Math.max(e.length, 4) * 1.2));
        ctx.setLineDash([]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Symbol and label
    const anchor = t.geometry === 'point' ? e.points[0] : e.points[Math.floor(e.points.length / 2)];
    const c = pt(anchor);
    if (t.geometry === 'point') {
      ctx.font = `700 10px ${VOICE}`;
      const flag = flagged ? (flagged.severity === 'warning' ? 'WARN' : 'CAUT') : '';
      const fw = flag ? ctx.measureText(flag).width + 8 : 0;
      const w = 22 + fw;
      ctx.fillStyle = 'rgba(11,11,11,0.85)';
      ctx.fillRect(c.x - 11, c.y - 11, w, 22);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(c.x - 11, c.y - 11, w, 22);
      const img = icons.get(`${e.type}|${ink}`);
      if (img) ctx.drawImage(img, c.x - 8, c.y - 8, 16, 16);
      if (flag) {
        ctx.fillStyle = ink;
        ctx.fillRect(c.x + 11, c.y - 11, fw, 22);
        ctx.fillStyle = '#000';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(flag, c.x + 15, c.y + 1);
      }
    }
    if (opts.showLabels) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      halo(ctx, e.label, c.x, c.y + (t.geometry === 'point' ? 14 : 4), `400 11px ${SANS}`);
    }
  }
}

function drawNorthArrow(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(11,11,11,0.85)';
  ctx.fillRect(x - 18, y - 30, 36, 56);
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 20);
  ctx.lineTo(x + 8, y + 6);
  ctx.lineTo(x, y);
  ctx.lineTo(x - 8, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.font = `600 12px ${VOICE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('N', x, y + 9);
  ctx.restore();
}

function niceLength(maxM: number) {
  const pow = 10 ** Math.floor(Math.log10(maxM));
  for (const m of [5, 2, 1]) if (m * pow <= maxM) return m * pow;
  return pow;
}

function drawTitleBlock(
  ctx: CanvasRenderingContext2D,
  map: L.Map,
  plan: SitePlan,
  analysis: Analysis,
  opts: RenderOptions,
  size: L.Point,
  h: number,
  imagery: RenderResult['imagery'],
) {
  const y0 = size.y;
  ctx.fillStyle = '#0b0b0b';
  ctx.fillRect(0, y0, size.x, h);
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(0, y0, size.x, 1);
  const site = describeSite(plan.origin);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#a3a3a3';
  ctx.font = `500 10px ${VOICE}`;
  ctx.fillText('SITE PLAN', 16, y0 + 12);
  ctx.fillStyle = '#fff';
  ctx.font = `600 20px ${VOICE}`;
  ctx.fillText(plan.name, 16, y0 + 26);
  ctx.font = `400 12px ${SANS}`;
  ctx.fillStyle = '#d6d6d6';
  ctx.fillText(`${plan.teamNumber ? `Team ${plan.teamNumber} · ` : ''}${site.name}`, 16, y0 + 54);
  const date = new Date().toISOString().slice(0, 10);
  const { warning, caution } = analysis.counts;
  ctx.fillText(`${date} · ${warning} warning${warning === 1 ? '' : 's'}, ${caution} caution${caution === 1 ? '' : 's'}`, 16, y0 + 72);
  ctx.fillStyle = '#8a8a8a';
  ctx.font = `400 10px ${SANS}`;
  const credit = opts.tiles ? `${opts.tiles.attribution}${opts.tiles.attributionUrl ? ` (${opts.tiles.attributionUrl})` : ''}` : '';
  const imageryNote = {
    ok: credit,
    blocked: 'Imagery not included: the tile service blocked export. Plan drawn to scale.',
    none: 'No imagery available for this view. Plan drawn to scale.',
    excluded: 'Imagery not included: Google imagery can’t be exported. Plan drawn to scale.',
    off: 'Imagery off. Plan drawn to scale.',
  }[imagery];
  const own = opts.overlay ? ` · Overlay: ${opts.overlay.credit || 'team’s own image'}` : '';
  ctx.fillText(`${imageryNote}${own}`, 16, y0 + h - 22, size.x - 32);

  // Scale bar
  const c = map.getCenter();
  const p1 = map.latLngToContainerPoint(c);
  const p2 = map.latLngToContainerPoint(destination({ lat: c.lat, lng: c.lng }, 90, 100));
  const pxPerM = Math.abs(p2.x - p1.x) / 100;
  const len = niceLength(160 / pxPerM);
  const bx = Math.min(size.x * 0.42, size.x - 480);
  const by = y0 + 30;
  const bw = len * pxPerM;
  ctx.fillStyle = '#fff';
  ctx.fillRect(bx, by, bw / 2, 6);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, bw, 6);
  ctx.font = `400 11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('0', bx, by + 10);
  ctx.textAlign = 'right';
  ctx.fillText(`${len} m`, bx + bw, by + 10);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a3a3a3';
  ctx.font = `500 10px ${VOICE}`;
  ctx.fillText('SCALE', bx, by - 16);

  // Zone legend
  const kinds = [...new Set(analysis.zones.map((z) => z.kind))].filter((k) => opts.visibleZones.includes(k));
  const lx = Math.max(bx + bw + 40, size.x - 280);
  ctx.fillText('ZONES', lx, y0 + 12);
  kinds.slice(0, 8).forEach((k, i) => {
    const col = Math.floor(i / 4);
    const row = i % 4;
    const x = lx + col * 130;
    const y = y0 + 32 + row * 18;
    const st = ZONE_STYLE[k];
    ctx.save();
    ctx.strokeStyle = st.color;
    ctx.lineWidth = 2;
    ctx.setLineDash(st.dash.split(' ').map(Number));
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x + 22, y + 6);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#d6d6d6';
    ctx.font = `400 10px ${SANS}`;
    ctx.fillText(ZONE_LABEL[k].text, x + 28, y);
  });
}
