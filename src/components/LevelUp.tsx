// "LEVEL UP": a banner that pulses in the middle of whatever is on screen for two seconds, with its sound. It is driven by the account's level itself, so it does not
// matter what earned it (a find, a fight, a metro cleared). The level last announced is kept on the phone: one reached while the app was away is shown when it comes back.
import { useEffect, useState } from 'react';
import { buzz } from '../lib/haptics';
import { chaChing } from '../lib/sound';

export default function LevelUp({ userId, level, sound }: { userId: string | null; level: number | null; sound: boolean }) {
  const [shown, setShown] = useState<{ level: number; id: number } | null>(null);
  useEffect(() => {
    if (!userId || level === null) return;
    const key = `wastelandmaps:level:${userId}`;
    const look = () => {
      if (document.hidden) return;
      let before: string | null = null;
      try { before = localStorage.getItem(key); if (before !== null && level <= Number(before)) return; localStorage.setItem(key, String(level)); } catch { return; }
      if (before === null) return;   // (the first time on this phone: nothing was reached just now)
      setShown({ level, id: Date.now() });
      if (sound) chaChing();
      buzz('levelup');
    };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, [userId, level]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => setShown(null), 2000);
    return () => window.clearTimeout(t);
  }, [shown]);
  if (!shown) return null;
  return (
    <div className="rm-levelup" role="status" key={shown.id}>
      <b>LEVEL UP</b><span>&gt; LEVEL {shown.level}</span>
    </div>
  );
}
