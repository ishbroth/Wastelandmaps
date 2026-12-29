// THE BIG MAP (touch screens): two taps on open map and the map takes the screen, the info screens pushed off it; two taps again, or a swipe that starts off the map (the title, the casing, the
// screen's very edge), and they are back. Held upright the swipe is up or down; turned sideways, any way. Zooming stays with + and − and the pinch.
import { useEffect, useRef, useState } from 'react';

export const touchScreen = (): boolean => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

const EDGE = 14;   // (the side strip: the casing, or the very edge of the glass; anywhere else on the map a drag only pans it)

export function useBigMap(opts: { map: () => Element | null; /** Things on the map that are not open space. */ ignore: string; /** Parts round the map a swipe may start on. */ chrome: string; off: boolean }): boolean {
  const [big, setBig] = useState(false);
  const o = useRef(opts); o.current = opts;
  const bigRef = useRef(false); bigRef.current = big;
  useEffect(() => { if (opts.off) setBig(false); }, [opts.off]);
  useEffect(() => {
    if (!touchScreen()) return;
    let down: { x: number; y: number; t: number; open: boolean; off: boolean } | null = null;
    let tapped: { x: number; y: number; t: number } | null = null;
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) { down = null; tapped = null; return; }
      const p = e.touches[0], at = e.target as Element, map = o.current.map();
      const open = !!map && map.contains(at) && !at.closest(o.current.ignore);
      const edge = p.clientX < EDGE || p.clientX > window.innerWidth - EDGE;
      down = { x: p.clientX, y: p.clientY, t: Date.now(), open, off: edge || at.matches(o.current.chrome) };
    };
    const move = (e: TouchEvent) => {
      if (!down || !down.off || !bigRef.current || e.touches.length !== 1) return;
      const p = e.touches[0], dx = Math.abs(p.clientX - down.x), dy = Math.abs(p.clientY - down.y);
      const sideways = window.matchMedia('(orientation: landscape)').matches;
      if (sideways ? Math.hypot(dx, dy) > 42 : dy > 42 && dy > dx) { down = null; tapped = null; setBig(false); }
    };
    const end = (e: TouchEvent) => {
      const d = down; down = null;
      if (!d || !d.open || o.current.off) { tapped = null; return; }
      const p = e.changedTouches[0], now = Date.now();
      if (now - d.t > 260 || Math.hypot(p.clientX - d.x, p.clientY - d.y) > 14) { tapped = null; return; }
      if (tapped && now - tapped.t < 380 && Math.hypot(p.clientX - tapped.x, p.clientY - tapped.y) < 44) { tapped = null; setBig((b) => !b); }
      else tapped = { x: p.clientX, y: p.clientY, t: now };
    };
    const opt = { capture: true, passive: true };
    document.addEventListener('touchstart', start, opt); document.addEventListener('touchmove', move, opt); document.addEventListener('touchend', end, opt);
    return () => { document.removeEventListener('touchstart', start, opt); document.removeEventListener('touchmove', move, opt); document.removeEventListener('touchend', end, opt); };
  }, []);
  return big;
}
