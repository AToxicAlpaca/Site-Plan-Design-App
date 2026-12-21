import L from 'leaflet';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { outline, type Analysis, type ZoneKind } from '../domain/analysis';
import { typeOf } from '../domain/catalog';
import { destination } from '../domain/geo';
import type { ElementTypeId, LatLng, SiteElement, SitePlan } from '../domain/types';
import { iconSvg } from './icons';
import { reduceMotion } from './motion';
import type { TileSpec } from './imagery';
import type { OverlayView } from './useOverlay';
import { LINE_STYLE, TILE_MAX_ZOOM, ZONE_LABEL, ZONE_STYLE, zoneDistance } from './style';
import { C } from '../styles/palette';

export interface MapApi {
  map: L.Map;
}

interface Props {
  plan: SitePlan;
  analysis: Analysis;
  tiles: TileSpec | null;
  overlay: OverlayView | null;
  selectedId: string;
  placing: ElementTypeId | null;
  draft: LatLng[];
  visibleZones: ZoneKind[];
  showLabels: boolean;
  onMapClick: (p: LatLng) => void;
  onMapDoubleClick: () => void;
  onSelect: (id: string) => void;
  onMove: (id: string, points: LatLng[]) => void;
  onCursor: (p: LatLng | null) => void;
  onReady: (api: MapApi) => void;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function severityFor(analysis: Analysis, id: string): 'w' | 'c' | '' {
  let s: 'w' | 'c' | '' = '';
  for (const c of analysis.checks) {
    if (!c.elementIds.includes(id)) continue;
    if (c.severity === 'warning') return 'w';
    if (c.severity === 'caution') s = 'c';
  }
  return s;
}

export function MapView(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layers = useRef<L.LayerGroup | null>(null);
  const [zoom, setZoom] = useState(17);
  const cb = useRef(props);
  useLayoutEffect(() => {
    cb.current = props;
  });

  // Create the map once.
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, {
      center: [props.plan.origin.lat, props.plan.origin.lng],
      zoom: 17,
      maxZoom: TILE_MAX_ZOOM,
      zoomControl: true,
      doubleClickZoom: false,
      keyboard: true,
      // MOT-03: no zoom and fade animation when the user asks for reduced motion.
      zoomAnimation: !reduceMotion(),
      fadeAnimation: !reduceMotion(),
      markerZoomAnimation: !reduceMotion(),
      inertia: !reduceMotion(),
    });
    // The team's own image sits above the imagery tiles and below the plan.
    map.createPane('own-image').style.zIndex = '250';
    L.control.scale({ metric: true, imperial: true, maxWidth: 160 }).addTo(map);
    layers.current = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => cb.current.onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng }));
    map.on('dblclick', () => cb.current.onMapDoubleClick());
    map.on('mousemove', (e: L.LeafletMouseEvent) => cb.current.onCursor({ lat: e.latlng.lat, lng: e.latlng.lng }));
    map.on('mouseout', () => cb.current.onCursor(null));
    map.on('zoomend', () => setZoom(map.getZoom()));
    mapRef.current = map;
    cb.current.onReady({ map });
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Imagery layer: rebuilt when the source, session or zoom limit changes.
  const tileLayer = useRef<L.TileLayer | null>(null);
  const tiles = props.tiles;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    tileLayer.current?.remove();
    tileLayer.current = null;
    if (!tiles) return;
    const layer = L.tileLayer(tiles.url, {
      maxZoom: TILE_MAX_ZOOM,
      maxNativeZoom: tiles.maxNativeZoom,
      crossOrigin: 'anonymous',
      bounds: tiles.bounds ? L.latLngBounds(tiles.bounds) : undefined,
    });
    layer.addTo(map).bringToBack();
    tileLayer.current = layer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiles?.key, tiles?.url]);

  // Imagery credit in the map corner. Google's changes with the view, so it is managed here rather than on the layer.
  const credit = tiles ? (tiles.attributionUrl ? `<a href="${esc(tiles.attributionUrl)}" target="_blank" rel="noopener noreferrer">${esc(tiles.attribution)}</a>` : esc(tiles.attribution)) : '';
  useEffect(() => {
    const ctl = mapRef.current?.attributionControl;
    if (!ctl || !credit) return;
    ctl.addAttribution(credit);
    return () => {
      ctl.removeAttribution(credit);
    };
  }, [credit]);

  // The team's own image.
  const ownImage = useRef<L.ImageOverlay | null>(null);
  const overlay = props.overlay;
  const overlayBounds = overlay ? JSON.stringify(overlay.bounds) : '';
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !overlay) return;
    const layer = L.imageOverlay(overlay.url, overlay.bounds, { pane: 'own-image', interactive: false, opacity: overlay.opacity, alt: 'Your own image' });
    layer.addTo(map);
    ownImage.current = layer;
    return () => {
      layer.remove();
      ownImage.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlay?.url, overlayBounds]);
  useEffect(() => {
    if (overlay) ownImage.current?.setOpacity(overlay.opacity);
  }, [overlay]);
  const overlayCredit = overlay ? esc(`Your image${overlay.credit ? `: ${overlay.credit}` : ''}`) : '';
  useEffect(() => {
    const ctl = mapRef.current?.attributionControl;
    if (!ctl || !overlayCredit) return;
    ctl.addAttribution(overlayCredit);
    return () => {
      ctl.removeAttribution(overlayCredit);
    };
  }, [overlayCredit]);

  // Cursor while placing.
  useEffect(() => {
    const c = mapRef.current?.getContainer();
    if (c) c.style.cursor = props.placing ? 'crosshair' : '';
  }, [props.placing]);

  // Redraw overlays whenever the plan or view options change.
  useEffect(() => {
    const group = layers.current;
    if (!group) return;
    group.clearLayers();
    const { plan, analysis, selectedId, visibleZones, showLabels } = props;

    // Zones first, beneath elements.
    for (const z of analysis.zones) {
      if (!visibleZones.includes(z.kind)) continue;
      const st = ZONE_STYLE[z.kind];
      const circle = L.circle([z.centre.lat, z.centre.lng], {
        radius: z.radiusM,
        color: st.color,
        weight: st.weight,
        dashArray: st.dash,
        fill: false,
        interactive: false,
      });
      group.addLayer(circle);
      const map = mapRef.current!;
      const c0 = map.latLngToContainerPoint([z.centre.lat, z.centre.lng]);
      const edge = destination(z.centre, 0, z.radiusM);
      const rPx = Math.abs(map.latLngToContainerPoint([edge.lat, edge.lng]).y - c0.y);
      // Small circles get no label at this zoom; zoom in to read them (they stay in the legend and inspector).
      if (showLabels && rPx >= 40) {
        const at = destination(z.centre, ZONE_LABEL[z.kind].at, z.radiusM);
        group.addLayer(
          L.tooltip({ permanent: true, direction: 'center', className: 'zone-label' })
            .setLatLng([at.lat, at.lng])
            .setContent(`<span class="zl-name">${esc(ZONE_LABEL[z.kind].text)}</span> <span class="zl-value">${esc(zoneDistance(z.radiusM))}</span>`),
        );
      }
    }

    for (const e of plan.elements) drawElement(group, e, e.id === selectedId, severityFor(analysis, e.id), showLabels);

    // Site origin
    group.addLayer(
      L.marker([plan.origin.lat, plan.origin.lng], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: 'origin-icon', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] }),
      }),
    );

    // Draft line/area while placing.
    if (props.placing && props.draft.length) {
      const pts = props.draft.map((p) => [p.lat, p.lng] as [number, number]);
      group.addLayer(L.polyline(pts, { color: C.statusDarkInfo, weight: 2, dashArray: '4 4', interactive: false }));
      for (const p of pts) group.addLayer(L.circleMarker(p, { radius: 4, color: C.statusDarkInfo, interactive: false }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.plan, props.analysis, props.selectedId, props.visibleZones, props.showLabels, props.draft, props.placing, zoom]);

  function drawElement(group: L.LayerGroup, e: SiteElement, selected: boolean, sev: 'w' | 'c' | '', showLabels: boolean) {
    const type = typeOf(e.type);
    const sel = C.statusDarkInfo;
    const ink = sev === 'w' ? C.statusDarkWarning : sev === 'c' ? C.statusDarkCaution : C.neutral0;
    const select = (ev: L.LeafletMouseEvent) => {
      L.DomEvent.stopPropagation(ev);
      if (!cb.current.placing) cb.current.onSelect(e.id);
    };
    if (type.geometry === 'point') {
      const c = e.points[0];
      const fp = outline(e).map((p) => [p.lat, p.lng] as [number, number]);
      const poly = L.polygon(fp, {
        color: selected ? sel : ink,
        weight: selected ? 2.5 : 1.5,
        fillColor: C.neutral950,
        fillOpacity: 0.35,
      });
      poly.on('click', select);
      group.addLayer(poly);
      // Direction tick for rotated things (azimuth, deflection, thrust).
      if (['launch-tower', 'lc-launch-pad', 'test-stand', 'blast-deflector'].includes(e.type)) {
        const tip = destination(c, e.rotation, Math.max(e.length, 4) * 1.2);
        group.addLayer(L.polyline([[c.lat, c.lng], [tip.lat, tip.lng]], { color: selected ? sel : ink, weight: 2, interactive: false }));
      }
      const flag = sev ? `<span class="flag ${sev}">${sev === 'w' ? 'WARNING' : 'CAUTION'}</span>` : '';
      const color = selected ? sel : sev === 'w' ? C.statusDarkWarning : sev === 'c' ? C.statusDarkCaution : C.neutral0;
      const icon = L.divIcon({
        className: `el-icon${selected ? ' selected' : ''}${sev ? ` sev-${sev}` : ''}`,
        html: `<span class="sym">${iconSvg(e.type, color, 16)}${flag}</span>`,
        iconSize: [sev ? 92 : 26, 26],
        iconAnchor: [13, 13],
      });
      const m = L.marker([c.lat, c.lng], {
        icon,
        draggable: true,
        keyboard: true,
        title: e.label,
        alt: `${e.label} (${type.name})`,
        riseOnHover: true,
      });
      m.on('click', select);
      m.on('dragend', () => {
        const ll = m.getLatLng();
        cb.current.onMove(e.id, [{ lat: ll.lat, lng: ll.lng }]);
      });
      if (showLabels)
        m.bindTooltip(esc(e.label), { permanent: true, direction: 'bottom', offset: [0, 10], className: 'el-label' });
      group.addLayer(m);
      return;
    }
    const pts = e.points.map((p) => [p.lat, p.lng] as [number, number]);
    if (type.geometry === 'line') {
      const st = LINE_STYLE[e.type] ?? { color: C.neutral0, weight: 2 };
      // Halo under the line so it reads on imagery.
      group.addLayer(L.polyline(pts, { color: C.neutral1000, weight: st.weight + 3, opacity: 0.6, interactive: false }));
      const line = L.polyline(pts, {
        color: selected ? sel : sev === 'w' ? C.statusDarkWarning : sev === 'c' ? C.statusDarkCaution : st.color,
        weight: st.weight,
        dashArray: st.dash,
      });
      line.on('click', select);
      if (showLabels) line.bindTooltip(esc(e.label), { permanent: true, direction: 'center', className: 'el-label' });
      group.addLayer(line);
    } else {
      const poly = L.polygon(pts, {
        color: selected ? sel : ink,
        weight: 2,
        dashArray: e.type === 'vegetation-clear-zone' ? '6 4' : undefined,
        fillColor: e.type === 'personnel-area' ? C.statusDarkInfo : C.neutral950,
        fillOpacity: 0.2,
      });
      poly.on('click', select);
      if (showLabels) poly.bindTooltip(esc(e.label), { permanent: true, direction: 'center', className: 'el-label' });
      group.addLayer(poly);
    }
    if (selected) {
      e.points.forEach((p, i) => {
        const v = L.marker([p.lat, p.lng], {
          draggable: true,
          icon: L.divIcon({ className: 'vertex-icon', iconSize: [12, 12] }),
          title: `Vertex ${i + 1}`,
        });
        v.on('dragend', () => {
          const ll = v.getLatLng();
          const next = e.points.map((q, j) => (j === i ? { lat: ll.lat, lng: ll.lng } : q));
          cb.current.onMove(e.id, next);
        });
        group.addLayer(v);
      });
    }
  }

  return <div id="map" ref={el} role="application" aria-label="Satellite map of the site plan" />;
}

