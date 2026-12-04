import type React from 'react';
import { turnShape } from '../lib/navigation';

/** The arrow of the next turn, drawn the way the road bends: a hooked quarter-turn for a turn, a half-bend for a slight one, a sharp hook, a U, a roundabout, a straight arrow, a flag at the end. */
export default function NavArrow({ text }: { text: string }) {
  const { kind, dir } = turnShape(text);
  const mirror = dir === 'l' ? 'translate(48 0) scale(-1 1)' : undefined;
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 6, strokeLinecap: 'butt' as const, strokeLinejoin: 'round' as const };
  const head = (x: number, y: number, deg: number) => <polygon points="-10,1 0,-13 10,1" transform={`translate(${x} ${y}) rotate(${deg})`} fill="currentColor" />;
  let body: React.ReactElement;
  switch (kind) {
    case 'turn': body = <><path d="M16 46 V30 A14 14 0 0 1 30 16 H32" {...stroke} />{head(34, 16, 90)}</>; break;
    case 'slight': body = <><path d="M18 46 V34 Q18 26 24 20 L28 15" {...stroke} />{head(30, 12, 42)}</>; break;
    case 'sharp': body = <><path d="M12 46 V28 Q12 16 22 16 Q30 16 34 24 L37 30" {...stroke} />{head(38, 33, 150)}</>; break;
    case 'uturn': body = <><path d="M14 46 V22 A10 10 0 0 1 34 22 V30" {...stroke} />{head(34, 34, 180)}</>; break;
    case 'round': body = <><path d="M24 46 V38" {...stroke} /><circle cx="24" cy="28" r="10" {...stroke} strokeWidth={5} />{head(36, 14, 40)}</>; break;
    case 'arrive': body = <><path d="M16 44 V6" {...stroke} /><path d="M16 8 H38 L32 16 L38 24 H16" fill="currentColor" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" /></>; break;
    default: body = <><path d="M24 46 V18" {...stroke} />{head(24, 14, 0)}</>;
  }
  return <svg className="em-nav-svg" viewBox="0 0 48 52" width="64" height="68" aria-hidden="true"><g transform={mirror}>{body}</g></svg>;
}
