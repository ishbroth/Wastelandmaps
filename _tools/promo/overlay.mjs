// The retro "atomic age" banners laid over the footage (injected into the page, so they are part of what is recorded): cream paper, a teal and red border, Showcard Gothic headlines, starbursts.
export const OVERLAY_JS = String.raw`(() => {
  if (window.__banner) return;
  const st = document.createElement('style');
  st.textContent = ` + '`' + String.raw`
  .pb { position: fixed; left: 50%; z-index: 2147483000; width: min(88vw, 400px); box-sizing: border-box; text-align: center; padding: 14px 22px 13px; background: #f6ecd0; color: #d3402a;
        border: 4px solid #1d5370; border-radius: 6px; box-shadow: 7px 7px 0 rgba(0,0,0,.5), inset 0 0 0 3px #f6ecd0, inset 0 0 0 5px #d3402a; transform-origin: 50% 50%; pointer-events: none; }
  .pb h2 { margin: 0; font: 400 31px/1.02 'Showcard Gothic','Cooper Black','Rockwell Extra Bold',serif; letter-spacing: .5px; text-shadow: 2.5px 2.5px 0 #1d5370; text-transform: uppercase; }
  .pb p { margin: 7px 0 0; font: 800 13.5px/1.25 'Rockwell Extra Bold','Rockwell',serif; letter-spacing: 1.6px; color: #1d5370; text-transform: uppercase; }
  .pb .st { position: absolute; width: 38px; height: 38px; display: grid; place-items: center; font: 400 20px/1 'Showcard Gothic',serif; color: #f6ecd0; background: #d3402a; border: 3px solid #1d5370; border-radius: 50%; box-shadow: 3px 3px 0 rgba(0,0,0,.45); }
  .pb .st.a { left: -17px; top: -17px; } .pb .st.b { right: -17px; bottom: -17px; background: #1d5370; border-color: #d3402a; }
  .pbk { position: fixed; z-index: 2147483000; padding: 9px 14px; background: #1d5370; color: #f6ecd0; font: 400 15px/1.1 'Showcard Gothic','Cooper Black',serif; letter-spacing: 1.5px; border: 3px solid #f6ecd0; box-shadow: 5px 5px 0 rgba(0,0,0,.5); text-transform: uppercase; pointer-events: none; transform-origin: 0 0; }
  .pbk::after { content: ''; position: absolute; left: 22px; bottom: -13px; border: 7px solid transparent; border-top: 8px solid #f6ecd0; }
  ` + '`' + String.raw`;
  document.head.appendChild(st);
  const pop = (el, ms, rot, exit = true) => {
    const a = el.animate([{ transform: 'translateX(-50%) scale(0.2) rotate(' + (rot - 14) + 'deg)', opacity: 0 }, { transform: 'translateX(-50%) scale(1.1) rotate(' + (rot + 2) + 'deg)', opacity: 1, offset: 0.55 }, { transform: 'translateX(-50%) scale(1) rotate(' + rot + 'deg)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'forwards' });
    a.onfinish = () => { el.style.transform = 'translateX(-50%) rotate(' + rot + 'deg)'; el.style.opacity = '1'; };
    if (exit) setTimeout(() => { el.animate([{ transform: 'translateX(-50%) scale(1) rotate(' + rot + 'deg)', opacity: 1 }, { transform: 'translateX(-50%) scale(0.3) rotate(' + (rot + 10) + 'deg)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).onfinish = () => el.remove(); }, ms);
    return a;
  };
  /** A banner: a headline, a line under it, where on the screen (as a share of its height), how long it stays and how it is tilted. */
  window.__banner = (head, sub, ms = 3200, top = 0.12, rot = -2.5) => {
    const el = document.createElement('div'); el.className = 'pb'; el.style.top = (top * 100) + '%';
    el.innerHTML = '<span class="st a">★</span><span class="st b">★</span><h2>' + head + '</h2>' + (sub ? '<p>' + sub + '</p>' : '');
    document.body.appendChild(el); pop(el, ms, rot); return el;
  };
  /** A small caption tag pointing down at something (x, y in css pixels). */
  window.__tag = (text, x, y, ms = 2600) => {
    const el = document.createElement('div'); el.className = 'pbk'; el.textContent = text; el.style.left = x + 'px'; el.style.top = y + 'px';
    document.body.appendChild(el);
    el.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).onfinish = () => el.remove(), ms);
    return el;
  };
})()`;
