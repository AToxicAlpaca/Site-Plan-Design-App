import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';
import type { ReactNode } from 'react';

export const PANEL_MIN = 240;
export const PANEL_MAX = 560;

/** A side panel that collapses to a rail and resizes by dragging (or arrow keys on) its inner edge. */
export function SidePanel({
  side,
  label,
  width,
  collapsed,
  onWidth,
  onCollapsed,
  children,
  id,
}: {
  side: 'left' | 'right';
  label: string;
  width: number;
  collapsed: boolean;
  onWidth: (w: number) => void;
  onCollapsed: (c: boolean) => void;
  children: ReactNode;
  id?: string;
}) {
  const clamp = (w: number) => Math.max(PANEL_MIN, Math.min(PANEL_MAX, Math.round(w)));
  const Close = side === 'left' ? PanelLeftClose : PanelRightClose;
  const Open = side === 'left' ? PanelLeftOpen : PanelRightOpen;

  if (collapsed)
    return (
      <aside className={`panel ${side} collapsed`} aria-label={label} id={id}>
        <button className="rail-button" onClick={() => onCollapsed(false)} aria-label={`Show ${label.toLowerCase()}`} title={`Show ${label.toLowerCase()}`}>
          <Open size={18} aria-hidden="true" />
          <span className="rail-text">{label}</span>
        </button>
      </aside>
    );

  return (
    <aside className={`panel ${side}`} aria-label={label} id={id} tabIndex={-1}>
      <div className="panel-tools">
        {side === 'right' ? null : <span className="label panel-label">{label}</span>}
        <button className="icon-button" onClick={() => onCollapsed(true)} aria-label={`Hide ${label.toLowerCase()}`} title={`Hide ${label.toLowerCase()}`}>
          <Close size={18} aria-hidden="true" />
        </button>
        {side === 'right' ? <span className="label panel-label">{label}</span> : null}
      </div>
      <div className="panel-body">{children}</div>
      <div
        className={`resize-handle ${side}`}
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${label.toLowerCase()}`}
        aria-valuemin={PANEL_MIN}
        aria-valuemax={PANEL_MAX}
        aria-valuenow={width}
        tabIndex={0}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 64 : 16;
          const grow = side === 'left' ? 'ArrowRight' : 'ArrowLeft';
          const shrink = side === 'left' ? 'ArrowLeft' : 'ArrowRight';
          if (e.key === grow) onWidth(clamp(width + step));
          else if (e.key === shrink) onWidth(clamp(width - step));
          else return;
          e.preventDefault();
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          const startX = e.clientX;
          const startW = width;
          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);
          const move = (ev: PointerEvent) => {
            const dx = ev.clientX - startX;
            const w = startW + (side === 'left' ? dx : -dx);
            if (w < PANEL_MIN - 80) onCollapsed(true);
            else onWidth(clamp(w));
          };
          const up = () => {
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
          };
          el.addEventListener('pointermove', move);
          el.addEventListener('pointerup', up);
          el.addEventListener('pointercancel', up);
        }}
      />
    </aside>
  );
}
