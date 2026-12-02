import { useEffect, useState } from 'react';
import { XP_EVENT } from '../lib/xpPop';

/** The "+4 XP" popups: each one floats up a few pixels over about a second and fades; several at once stack without touching. */
export default function XpPopups() {
  const [pops, setPops] = useState<{ id: number; n: number }[]>([]);
  useEffect(() => {
    let next = 1;
    const on = (e: Event) => {
      const n = Number((e as CustomEvent).detail) || 0;
      if (n <= 0) return;
      const id = next++;
      setPops((p) => [...p.slice(-4), { id, n }]);
      window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1500);
    };
    window.addEventListener(XP_EVENT, on);
    return () => window.removeEventListener(XP_EVENT, on);
  }, []);
  if (!pops.length) return null;
  return (
    <div className="rm-xp-pops" aria-live="polite">
      {pops.map((p, i) => <span key={p.id} className="rm-xp-pop" style={{ ['--slot' as string]: pops.length - 1 - i }}>+{p.n} XP</span>)}
    </div>
  );
}
