import { distanceParts, formatDistanceLong, streetOf } from '../lib/navigation';
import { voiceAvailable } from '../lib/voice';
import NavArrow from './NavArrow';

/** The navigation over the map: at the top the next turn drawn as it bends, how far to it and the road it leads onto; at the bottom the arrival time, the distance and the time left, then the voice, walking and END. */
export default function NavBanner({ destination, instruction, toTurn, remaining, seconds, busy, onEnd, voiceOn, onVoice, walking, onWalking }: {
  destination: string;
  instruction: string;
  toTurn: number | null;
  remaining: number | null;
  seconds: number | null;
  /** 'ROUTING', 'REROUTING' or empty. */
  busy: string;
  onEnd: () => void;
  voiceOn: boolean;
  onVoice: () => void;
  /** Walking directions (lit) instead of driving ones. */
  walking: boolean;
  onWalking: () => void;
}) {
  const left = remaining !== null && seconds !== null;
  const eta = left ? new Date(Date.now() + (seconds as number) * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '') : '--';
  const [dn, du] = remaining !== null ? distanceParts(remaining) : ['--', ''];
  const mins = left ? Math.max(1, Math.round((seconds as number) / 60)) : 0;
  const hm = !left ? '--' : mins >= 60 ? `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}` : String(mins);
  return (
    <>
      <div className="rm-nav" role="region" aria-label="Navigation">
        <div className="rm-nav-turn">
          <span className="rm-nav-arrow" aria-hidden="true">{busy ? <span className="rm-nav-busy">…</span> : <NavArrow text={instruction} />}</span>
          <div className="rm-nav-text">
            <b>{busy ? `${busy}…` : toTurn !== null ? formatDistanceLong(toTurn, walking) : '—'}</b>
            {!busy && <span>{instruction ? streetOf(instruction, destination) : 'Head to the route'}</span>}
          </div>
        </div>
      </div>
      <div className="rm-nav-bottom" role="status">
        <div className="rm-nav-stats">
          <div><b>{eta}</b><small>arrival</small></div>
          <div><b>{dn}</b><small>{du}</small></div>
          <div><b>{hm}</b><small>{mins >= 60 ? 'hr:min' : 'minutes'}</small></div>
        </div>
        <span className="rm-nav-buttons">
          {voiceAvailable() && (
            <button type="button" className="rm-btn rm-btn-ghost rm-nav-voice" onClick={onVoice} aria-pressed={voiceOn} aria-label={voiceOn ? 'Turn the voice off' : 'Turn the voice on'} title={voiceOn ? 'Voice on' : 'Voice off'}>
              <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 9.5h4l5-4v13l-5-4H4Z" fill="currentColor" />
                <path d="M16.5 9a4.2 4.2 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" />
              </svg>
            </button>
          )}
          <button type="button" className="rm-btn rm-btn-ghost rm-nav-voice rm-nav-walk" onClick={onWalking} aria-pressed={walking} aria-label={walking ? 'Back to driving directions' : 'Walking directions'} title={walking ? 'Walking directions' : 'Driving directions'}>
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="13.5" cy="4.2" r="1.9" fill="currentColor" />
              <path d="M12.6 8.6 11 14.2M12.6 9.6 9.2 12.4M12.8 9.6l3.6 2.4M11 14.2l-3 7M11 14.2l3.4 3.2.8 4" />
            </svg>
          </button>
          <button type="button" className={'rm-btn rm-nav-end' + (remaining === 0 && toTurn === 0 ? ' rm-nav-arrived' : '')} onClick={onEnd}>{remaining === 0 && toTurn === 0 ? 'ARRIVED' : 'END'}</button>
        </span>
      </div>
    </>
  );
}
