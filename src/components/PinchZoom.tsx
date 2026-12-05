import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A picture filling its box (sized to fit, centred, whichever way up the phone is held) that can be pinched larger with two fingers, dragged about when it is larger, and put back with a tap.
 * A tap on the picture at its fitted size is reported as `onTap` (the caller closes the view). The mouse wheel zooms too; a double tap or double click toggles 2.5 times.
 */
export default function PinchZoom({ src, alt, onTap }: { src: string; alt: string; onTap: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const cur = useRef(t); cur.current = t;
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ d: number; s: number; x: number; y: number; mx: number; my: number } | null>(null);
  const moved = useRef(false);
  const lastTap = useRef(0);

  /** Keeps the picture from being dragged out of view: the most it can move is what sticks out past the box. */
  const limit = useCallback((s: number, x: number, y: number) => {
    const el = box.current, im = img.current;
    if (!el || !im) return { s, x: 0, y: 0 };
    const w = el.clientWidth, h = el.clientHeight, nw = im.naturalWidth || w, nh = im.naturalHeight || h;
    const fit = Math.min(w / nw, h / nh, 1e9), iw = Math.min(nw * fit, w), ih = Math.min(nh * fit, h);
    const mx = Math.max(0, (iw * s - w) / 2), my = Math.max(0, (ih * s - h) / 2);
    return { s, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  }, []);
  const apply = useCallback((s: number, x: number, y: number) => setT(limit(Math.max(1, Math.min(6, s)), x, y)), [limit]);

  // turned sideways (or any change of size): back to the fitted picture
  useEffect(() => {
    const reset = () => setT({ s: 1, x: 0, y: 0 });
    window.addEventListener('resize', reset);
    window.addEventListener('orientationchange', reset);
    return () => { window.removeEventListener('resize', reset); window.removeEventListener('orientationchange', reset); };
  }, []);
  // the wheel (a mouse or a trackpad pinch)
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const c = cur.current; apply(c.s * Math.exp(-e.deltaY * 0.0015), c.x, c.y); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [apply]);

  const dist = () => { const p = [...ptrs.current.values()]; return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); };
  const mid = () => { const p = [...ptrs.current.values()]; return p.length < 2 ? { x: p[0]?.x ?? 0, y: p[0]?.y ?? 0 } : { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }; };
  const begin = () => { const m = mid(); gesture.current = { d: dist(), s: cur.current.s, x: cur.current.x, y: cur.current.y, mx: m.x, my: m.y }; };

  return (
    <div
      ref={box}
      className="rm-pz"
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (ptrs.current.size === 1) moved.current = false;
        begin();
        setDragging(true);
      }}
      onPointerMove={(e) => {
        if (!ptrs.current.has(e.pointerId)) return;
        ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const g = gesture.current;
        if (!g) return;
        const m = mid();
        if (Math.hypot(m.x - g.mx, m.y - g.my) > 6 || ptrs.current.size > 1) moved.current = true;
        if (ptrs.current.size >= 2 && g.d > 0) apply(g.s * (dist() / g.d), g.x + (m.x - g.mx), g.y + (m.y - g.my));
        else if (g.s > 1) apply(g.s, g.x + (m.x - g.mx), g.y + (m.y - g.my));
      }}
      onPointerUp={(e) => {
        ptrs.current.delete(e.pointerId);
        if (ptrs.current.size > 0) { begin(); return; }
        gesture.current = null;
        setDragging(false);
        if (cur.current.s < 1.03) setT({ s: 1, x: 0, y: 0 });
        if (moved.current) return;
        const now = Date.now();
        if (now - lastTap.current < 320) { lastTap.current = 0; if (cur.current.s > 1.05) setT({ s: 1, x: 0, y: 0 }); else apply(2.5, 0, 0); return; }
        lastTap.current = now;
        if (cur.current.s > 1.05) { setT({ s: 1, x: 0, y: 0 }); return; }
        window.setTimeout(() => { if (lastTap.current !== 0 && Date.now() - lastTap.current >= 300) { lastTap.current = 0; onTap(); } }, 320);
      }}
      onPointerCancel={(e) => { ptrs.current.delete(e.pointerId); gesture.current = null; setDragging(false); }}
    >
      <img ref={img} src={src} alt={alt} draggable={false} style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})`, transition: dragging ? 'none' : 'transform 0.18s ease-out' }} />
    </div>
  );
}
