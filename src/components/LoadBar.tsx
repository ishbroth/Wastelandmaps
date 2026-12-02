/** A thin loading bar in the terminal's green: it fills quickly at first and slows toward the end (it is never full until the thing is ready and this is taken away). */
export default function LoadBar({ label, seconds = 8 }: { label?: string; seconds?: number }) {
  return (
    <div className="rm-loadbar" role="progressbar" aria-label={label ?? 'Loading'}>
      {label && <span className="rm-loadbar-label">{label}</span>}
      <div className="rm-loadbar-track"><div className="rm-loadbar-fill" style={{ animationDuration: `${seconds}s` }} /></div>
    </div>
  );
}
