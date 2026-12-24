// The Pip-Boy's casing dips down over the screen's corner under the name, to carry the dial and amber light of the app icon. The screen itself is cut to that shape and
// its green edge and glow are drawn here as ONE line round the whole of it, so there is no join where the notch meets the old frame. (Seen only in the shell.)
import { useLayoutEffect, useState } from 'react';

/** The outline of a screen of this size with the notch in its top left corner, `i` pixels in from the edge; `radius` is the corner radius at the edge. */
function outline(w: number, h: number, radius: number, i: number): string {
  const r = radius - i, top = 28.5 + i;
  return `M ${i} 54 Q ${i} ${top} 24 ${top} H 114 Q 119 ${top} 122 ${top - 3} L 145.5 ${i + 2.6} Q 148 ${i} 152 ${i} H ${w - radius} A ${r} ${r} 0 0 1 ${w - i} ${radius}`
    + ` V ${h - radius} A ${r} ${r} 0 0 1 ${w - radius} ${h - i} H ${radius} A ${r} ${r} 0 0 1 ${i} ${h - radius} Z`;
}

interface Box { x: number; y: number; w: number; h: number; r: number }

export default function ShellNotch() {
  const [box, setBox] = useState<Box | null>(null);
  const [mark, setMark] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const screen = document.querySelector<HTMLElement>('.rm-screen'), app = document.querySelector<HTMLElement>('.rm-app');
    if (!mark || !screen || !app) return;
    const fit = () => {
      // (only where the notch is shown: the shell, the Pip-Boy look, and not while navigating, when the screen takes the whole phone)
      const on = getComputedStyle(mark).display !== 'none';
      screen.classList.toggle('rm-notched', on);
      if (!on) { screen.style.clipPath = ''; setBox(null); return; }
      const a = mark.getBoundingClientRect(), s = screen.getBoundingClientRect();
      const r = parseFloat(getComputedStyle(screen).borderTopRightRadius) || 0;
      screen.style.clipPath = `path('${outline(s.width, s.height, r, 0)}')`;
      setBox({ x: s.left - a.left, y: s.top - a.top, w: s.width, h: s.height, r });
    };
    fit();
    const sizes = new ResizeObserver(fit), looks = new MutationObserver(fit);
    sizes.observe(screen); sizes.observe(document.documentElement);
    looks.observe(app, { attributes: true, attributeFilter: ['class'] });
    looks.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-look'] });
    window.addEventListener('resize', fit);
    return () => { sizes.disconnect(); looks.disconnect(); window.removeEventListener('resize', fit); screen.classList.remove('rm-notched'); screen.style.clipPath = ''; };
  }, [mark]);
  const base = import.meta.env.BASE_URL;
  return (
    <div className="rm-notch" aria-hidden="true" ref={setMark}>
      {box && (
        <svg className="rm-notch-frame" style={{ left: box.x, top: box.y }} width={box.w} height={box.h}>
          <defs>
            <filter id="rm-notch-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9" /></filter>
            <mask id="rm-notch-out" maskUnits="userSpaceOnUse" x="-40" y="-40" width={box.w + 80} height={box.h + 80}><rect x="-40" y="-40" width={box.w + 80} height={box.h + 80} fill="#fff" /><path d={outline(box.w, box.h, box.r, 0)} fill="#000" /></mask>
          </defs>
          <g mask="url(#rm-notch-out)"><path className="rm-notch-glow" d={outline(box.w, box.h, box.r, 0)} filter="url(#rm-notch-blur)" /></g>
          {/* the recess the screen sits in, as round the other screens: the lit lip of the casing, then a dark channel */}
          <g mask="url(#rm-notch-out)"><path className="rm-notch-lip" d={outline(box.w, box.h, box.r, 0)} /><path className="rm-notch-channel" d={outline(box.w, box.h, box.r, 0)} /></g>
          <path className="rm-notch-line" d={outline(box.w, box.h, box.r, 1.5)} />
        </svg>
      )}
      <img className="rm-notch-dial" src={`${base}pip-dial.png`} alt="" />
      <img className="rm-notch-diode" src={`${base}pip-diode.png`} alt="" />
    </div>
  );
}
