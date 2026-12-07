import { useEffect, useRef, useState } from 'react';

/**
 * The "N% EXPLORED" bubble under the title. It stays on the screen as the map is moved: while the map is being panned the number spins (random digits running), and when the map has
 * settled it lands on the real number. (The last real text is kept, so a moment with no answer never takes the bubble away.)
 */
export default function ExploredBubble({ text, spinning }: { text: string; spinning: boolean }) {
  const last = useRef('');
  if (text) last.current = text;
  const shown = text || last.current;
  const [digits, setDigits] = useState('');
  useEffect(() => {
    if (!spinning) { setDigits(''); return; }
    const t = window.setInterval(() => setDigits((Math.random() * 99.9).toFixed(1)), 70);
    return () => window.clearInterval(t);
  }, [spinning]);
  if (!shown) return null;
  const out = spinning && digits ? shown.replace(/^[\d.,]+/, digits) : shown;
  return <div className="rm-poster-explored">{out}</div>;
}
