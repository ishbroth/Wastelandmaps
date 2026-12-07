import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import ScrollRow from './ScrollRow';
import { shuffledShowcase } from '../lib/showcase';
import { suggest, suggestProblem, type Suggestion } from '../lib/addressSearch';
import { hapticsAvailable, hapticsEnabled, setHaptics } from '../lib/haptics';

/**
 * The second line of a result. For a business or other named place ("Home Depot") it is its street address, then its city and state: the street address is in the bright green
 * and the rest stays subdued, on the same line (wrapping down if it has to). For a plain address the first line is already the street, and this line is all subdued.
 */
function Secondary({ main, text, area }: { main: string; text: string; area?: boolean }) {
  if (area || /^d/.test(main.trim())) return <i>{text}</i>;   // (a city or region, or a plain address whose first line is the street already)
  const parts = text.split(',');
  const first = parts[0].trim();
  // a named place: its street is the first part when the line is a street, then a city, a state and maybe a country ("Mission Blvd, San Diego, CA, USA"), or when it has a number or a street word in it
  const streetWord = /(st|street|ave|avenue|blvd|boulevard|dr|drive|rd|road|way|ln|lane|ct|court|pl|place|hwy|highway|pkwy|parkway|plaza|square|pier|row|trail|terrace|circle|cir).?/i.test(first);
  if (parts.length < 3 || !(parts.length >= 4 || /d/.test(first) || streetWord)) return <i>{text}</i>;
  return <i><span className="rm-sg-street">{parts[0]}</span>{text.slice(parts[0].length)}</i>;
}

/** Cities with a permanent landmark snapshot, as one-click starting points (a different order each visit, three showing at a time). Typing also suggests real addresses. */
export default function SearchBar({ busy, disabled, initial, onSearch, onPick, recents, onPickRecent, onSignIn, tracking, onToggleTracking, soundOn, onToggleSound }: {
  busy: boolean; disabled: boolean; initial: string; onSearch: (q: string) => void; onPick: (s: Suggestion) => void; /** Signed in: the home vault first, then addresses navigated to before, shown when the field is first tapped. */ recents?: { id: string; main: string; secondary: string; home?: boolean; /** The picture of the place as it is on the map (the vault cog with its house). */ icon?: string }[]; onPickRecent?: (id: string) => void; /** Present while signed out: the SIGN IN button beside AUTO-DISCOVER. */ onSignIn?: () => void; tracking: boolean; onToggleTracking: () => void; /** Sound effects are on, and the switch for them (a small speaker beside AUTO-DISCOVER). */ soundOn: boolean; onToggleSound: () => void;
}) {
  const off = busy || disabled;
  const [value, setValue] = useState(initial);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [problem, setProblem] = useState('');
  const typed = useRef(false);
  /** The dropdown is open while the field is focused or tapped (a tap on a field that is still focused, after clearing it, opens it again). */
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(0);
  const cities = useMemo(() => shuffledShowcase(), []);
  const [vibration, setVibration] = useState(hapticsEnabled());

  // suggestions for what is being typed (not for text the page put there itself)
  useEffect(() => {
    if (!typed.current) return;
    const q = value.trim();
    if (q.length < 3 || off) {
      setItems([]);
      return;
    }
    const mine = ++latest.current;
    const timer = window.setTimeout(() => {
      void suggest(q).then((found) => {
        if (mine === latest.current) {
          setItems(found);
          setProblem(found.length === 0 ? suggestProblem : '');
          setActive(-1);
        }
      });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [value, off]);

  const close = () => {
    typed.current = false;
    setOpen(false);
    latest.current++;
    setItems([]);
    setActive(-1);
  };
  const choose = (s: Suggestion) => {
    close();
    setValue(s.text);
    onPick(s);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (active >= 0 && items[active]) return choose(items[active]);
    close();
    if (value.trim()) onSearch(value.trim());
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (items.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
    else if (e.key === 'Escape') close();
  };

  // only a phone (a touch screen, or a narrow window, in the browser or in the app) gives the whole screen to the typing; on a computer the list drops down right under the field
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse), (max-width: 760px)').matches);
  useEffect(() => { const m = window.matchMedia('(pointer: coarse), (max-width: 760px)'); const f = () => setPhone(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const takeover = open && !off && phone;
  const overlayInput = useRef<HTMLInputElement>(null);
  // the keyboard comes up at once: focus passes to the field in the layer within the same touch that focused the one on the page (a second tap is not needed)
  useLayoutEffect(() => { if (takeover) overlayInput.current?.focus(); }, [takeover]);
  /** The field (twice: where it stands on the page, and in the layer that takes over the screen while it is used). */
  const formEl = (ref: React.RefObject<HTMLInputElement | null>, ov: boolean) => (
    <form onSubmit={submit} className="rm-search-row">
      <label htmlFor={ov ? 'rm-q2' : 'rm-q'} className="rm-sr">City or address</label>
      <span className="rm-prompt" aria-hidden="true">&gt;</span>
      <input
        id={ov ? 'rm-q2' : 'rm-q'}
        ref={ref}
        value={value}
        onChange={(e) => { typed.current = true; setOpen(true); setValue(e.target.value); }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onPointerDown={() => setOpen(true)}
        onKeyDown={onKey}
        onBlur={() => { if (ov) window.setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) { if (!value.trim()) setOpen(false); } }, 200); }}
        placeholder="Enter a city or an address"
        autoComplete="off"
        spellCheck={false}
        role="combobox"
        aria-expanded={items.length > 0}
        aria-autocomplete="list"
        disabled={off}
      />
      {(value || open) && !off && <button type="button" className="rm-clear" aria-label={value ? 'Clear' : 'Close'} title={value ? 'Clear' : 'Close'} onMouseDown={(e) => e.preventDefault()} onClick={() => { if (!value) { close(); ref.current?.blur(); return; } close(); setValue(''); if (ov || !phone) { setOpen(true); (ov ? overlayInput : input).current?.focus(); } else ref.current?.blur(); }}>×</button>}   {/* (on a phone, clearing the text on the page leaves the bar where it is: it goes up to the top only when the line, or the address in it, is tapped) */}
      <button type="submit" className="rm-btn" disabled={off || !value.trim()}>{busy ? 'SCANNING…' : 'SCAN'}</button>
    </form>
  );
  const listsEl = (
    <>
      {open && !off && !value.trim() && items.length === 0 && recents && recents.length > 0 && (
        <ul className="rm-suggest rm-recents" role="listbox" aria-label="Your vault and places you have navigated to">
          {recents.map((r) => (
            <li key={r.id} role="option" aria-selected="false">
              <button type="button" className={r.home ? 'home' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => { close(); onPickRecent?.(r.id); }}>
                {r.icon ? <span className="rm-recent-ico" aria-hidden="true" dangerouslySetInnerHTML={{ __html: r.icon }} /> : null}
                <span className="rm-recent-text"><b>{r.icon ? '' : r.home ? '⌂ ' : ''}{r.main}</b>
                <Secondary main={r.main} text={r.secondary} /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && items.length === 0 && problem && value.trim().length >= 3 && <p className="rm-suggest-problem" role="status">{problem}</p>}
      {open && items.length > 0 && (
        <ul className="rm-suggest" role="listbox">
          {items.map((s, i) => (
            <li key={s.id} role="option" aria-selected={i === active}>
              <button type="button" className={i === active ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(s)}>
                <b>{s.main}</b>
                <Secondary main={s.main} text={s.secondary} area={s.area} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <>
    <div className="rm-search">
      {formEl(input, false)}
      {!phone && !off && listsEl}
      <div className={`rm-quick${onSignIn ? '' : ' rm-quick-in'}`}>
        <button type="button" className={`rm-track${tracking ? ' on' : ''}`} aria-pressed={tracking} onClick={onToggleTracking} title="Discover places automatically when you are near them">
          {tracking ? '◉ AUTO-DISCOVER ON' : '○ AUTO-DISCOVER OFF'}
        </button>
        <button type="button" className={`rm-icon-toggle${soundOn ? ' on' : ''}`} aria-pressed={soundOn} onClick={onToggleSound} title={soundOn ? 'Sound on' : 'Sound off'} aria-label={soundOn ? 'Sound on: tap to turn off' : 'Sound off: tap to turn on'}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9.5v5h4l5 4v-13l-5 4z" fill="currentColor" />
            <path d="M16.5 9a4 4 0 0 1 0 6" />
            <path d="M19 6.5a8 8 0 0 1 0 11" />
          </svg>
        </button>
        {hapticsAvailable() && (
          <button type="button" className={`rm-icon-toggle${vibration ? ' on' : ''}`} aria-pressed={vibration} onClick={() => { setHaptics(!vibration); setVibration(!vibration); }} title={vibration ? 'Vibration on' : 'Vibration off'} aria-label={vibration ? 'Vibration on: tap to turn off' : 'Vibration off: tap to turn on'}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="8" y="3" width="8" height="18" rx="1.5" />
              <path d="M4.5 8v8" />
              <path d="M2 10.5v3" />
              <path d="M19.5 8v8" />
              <path d="M22 10.5v3" />
            </svg>
          </button>
        )}
        {onSignIn && <button type="button" className="rm-signin" onClick={onSignIn}>SIGN IN</button>}
      </div>
      <div className="rm-try">
        <span>TRY</span>
        <ScrollRow className="rm-try-row" label="Cities to try">
          {cities.map((p) => (
            <button key={p} type="button" className="rm-try-city" disabled={off} onClick={() => { close(); setValue(p); onSearch(p); }} title={p}>{p.split(',')[0]}</button>
          ))}
        </ScrollRow>
      </div>
    </div>
    {takeover && createPortal(
      <div className="rm-takeover-layer" role="dialog" aria-label="Search for a city or an address">
        {formEl(overlayInput, true)}
        {listsEl}
      </div>,
      document.body,
    )}
    </>
  );
}
