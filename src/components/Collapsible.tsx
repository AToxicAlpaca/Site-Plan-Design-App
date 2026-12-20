import { useState, type ReactNode } from 'react';

/** Section with a header that hides and shows its body. Open state is remembered per id. */
export function Collapsible({ id, title, extra, children, defaultOpen = true }: { id: string; title: ReactNode; extra?: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const key = `section-open:${id}`;
  const [open, setOpen] = useState(() => {
    const v = localStorage.getItem(key);
    return v === null ? defaultOpen : v === '1';
  });
  return (
    <section className="section collapsible" aria-labelledby={`${id}-h`}>
      <div className="collapsible-head">
        <button
          id={`${id}-h`}
          className="group-head"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => {
            setOpen(!open);
            localStorage.setItem(key, open ? '0' : '1');
          }}
        >
          <span className="chev" aria-hidden="true">
            {open ? '▾' : '▸'}
          </span>
          <h2>{title}</h2>
        </button>
        {extra}
      </div>
      {open && (
        <div id={`${id}-body`} className="collapsible-body">
          {children}
        </div>
      )}
    </section>
  );
}
