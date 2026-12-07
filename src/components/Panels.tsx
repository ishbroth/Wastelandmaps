import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { distanceMeters, subtitle, type CategoryId, type Location } from '../lib/wasteland';
import { freeRenderFor } from '../lib/renders';
import { LOOT_CAP } from '../lib/raid/loot';
import { waitingLine } from '../lib/waitingLoot';
import { enemiesLine, lootSummary, raidFor } from '../lib/raid/raid';
import VacationCog from './VacationCog';
import LockIcon from './LockIcon';
import type { VacationChoice, VacationOffer } from './VaultHome';
import { isNative, purchasesAvailable } from '../lib/native';
import Leaderboard from './Leaderboard';
import AtlasProgress, { type AtlasFocus } from './AtlasProgress';
import AccountEdit from './AccountEdit';
import Caps, { CapIcon } from './Caps';
import { InhalerIcon, StimpakIcon } from './ItemIcons';
import { STIMPAK_TRADES, TIME_TRADES, offersFor, tradeWindow } from '../../supabase/functions/_shared/stimpak';
import ConfirmSpend from './ConfirmSpend';
import BuyCaps from './BuyCaps';
import { METRO_COST, caps, loadTradesBought, tradeStimpak, tradeTime, atlasUnlock, craftWeapon, deleteAccount, requestDeleteAccount, signOut, myCallsign, type Account, type FoundPlace } from '../lib/account';
import { levelInfo, pointsFor } from '../lib/points';
import { minZoomFor } from './MapView';
import { LOOT_TYPES, canAfford, describeBag, type LootBag } from '../lib/raid/loot';
import { WEAPON_CLASS_IDS, WEAPON_CLASSES, magazineOf, nextWeapon, weaponAt, type Weapon, type WeaponClass } from '../lib/raid/weapons';
import { loadEquipped, saveEquipped, type Equipped } from '../lib/raid/equipped';

import { placeIcon } from '../lib/placeIcons';
import CategoryChips from './CategoryChips';
import { iconHtmlFor } from '../lib/landmarkIcons';
import { buildShareUrl, shareMapView } from '../lib/share';
import type { LookId } from '../lib/looks';
import Gallery from './Gallery';
import type { GalleryItem } from '../lib/account';
import { printImage, renderMapPoster, saveImage, type MapPosterInput } from '../lib/poster';
import type { Region } from '../lib/google';

/** Is this place's snapshot unlocked? The same test the snapshot button uses: a free landmark, a place unlocked with a credit, or your home (unlocked under its vault key). */
function snapshotUnlocked(account: Account, id: string, own = false): boolean {
  // a cleared place was unlocked: the raid is refused on the server until it is (so a cleared one never shows as locked, whichever way it was unlocked: one at a time, or the whole metro's atlas)
  if (account.unlocked.has(id) || account.cleared.has(id) || (!own && freeRenderFor(id))) return true; // (own: only what this person unlocked themselves; a free landmark is not theirs until they do)
  if (id.startsWith('me:')) {
    const place = id.slice(3);
    for (const key of account.unlocked) if (key.startsWith(`vault:${place}:`)) return true;
  }
  return false;
}

const miles = (m: number) => (m < 160 ? `${Math.round(m * 3.281)} ft` : `${(m / 1609.34).toFixed(1)} mi`);

export function LocationsPanel({ found, metro, atlasMetro, zoom, account, region, locations: everywhere, hidden, onToggleCategory, atlasOn, onToggleAtlas, atlasCount, selectedId, visited, cleared, onSelect, vacation, onVacation }: {
  /** The places discovered in person (for the order of the completed list by time). */
  found: FoundPlace[];
  /** Vacation vaults: a cog beside [CLEARED] on a cleared place outside the home metro. */
  vacation?: VacationOffer;
  onVacation?: (choice: VacationChoice) => void;
  /** The metro the map is over right now at city level (null zoomed out or over open country): Project: Atlas names it, and is switched off without one. */
  atlasMetro?: { id: string; name: string } | null;
  /** The metro under the map: the list is its places only, and changes as the map moves to another metro (its Project: Atlas sits above the list). */
  metro?: { id?: string; name?: string; lat?: number; lng?: number; radiusKm?: number } | null;
  /** How far in the map is: the lists follow it, like the markers do (zoomed far out, only the biggest landmarks are listed; coming in, more of the places come into the lists). */
  zoom?: number;
  account: Account;
  region: Region | null;
  locations: Location[];
  hidden: Set<CategoryId>;
  onToggleCategory: (id: CategoryId) => void;
  /** Project: Atlas (once bought for this metro): the addresses other people mapped are on the map, and the switch for that, and how many of them there are here. */
  atlasOn: boolean;
  onToggleAtlas: () => void;
  atlasCount: number;
  selectedId: string | null;
  visited: Set<string>;
  /** Places already looted. */
  cleared: Set<string>;
  onSelect: (id: string) => void;
}) {
  // only the places of the metro the map is over (a metro looked at earlier stays loaded on the map, but not in this list)
  const here = metro?.lat !== undefined && metro.lng !== undefined && metro.radiusKm ? { lat: metro.lat, lng: metro.lng, reach: (metro.radiusKm + 3) * 1000 } : null;
  const locations = useMemo(() => (here ? everywhere.filter((l) => distanceMeters(here, l.position) <= here.reach) : everywhere), [everywhere, here?.lat, here?.lng, here?.reach]); // eslint-disable-line react-hooks/exhaustive-deps
  // distances are from where the search landed when that is in this metro, otherwise from the metro's middle
  const from = region && (!here || distanceMeters(here, region.center) <= here.reach) ? region.center : here;
  const rows = useMemo(() => {
    if (!from) return [];
    return locations
      .filter((l) => !hidden.has(l.category) && (zoom === undefined || minZoomFor(l, selectedId) <= Math.round(zoom)))
      .map((l) => ({ l, d: distanceMeters(from, l.position) }))
      // zoomed out the biggest places come first (the landmarks), nearer in the nearest first
      .sort((a, b) => (zoom !== undefined && zoom < 11 ? pointsFor(b.l) - pointsFor(a.l) || a.d - b.d : a.d - b.d));
  }, [locations, hidden, from?.lat, from?.lng, zoom === undefined ? -1 : Math.round(zoom), selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => {
    const m = new Map<CategoryId, number>();
    locations.forEach((l) => m.set(l.category, (m.get(l.category) ?? 0) + 1));
    return m;
  }, [locations]);

  // the three lists of the missions (available, active, completed), each a window of five rows with the fifth cut off a little
  const [sort, setSort] = useState<'dist' | 'time'>('dist');
  const foundAt = useMemo(() => new Map(found.map((f) => [f.id, f.foundAt])), [found]);
  const sections = useMemo(() => {
    const available: typeof rows = [], completed: typeof rows = [];
    const active: { r: (typeof rows)[number]; g: number }[] = [];
    for (const r of rows) {
      const id = r.l.id, disc = !!account.session && visited.has(id), purged = !!account.session && cleared.has(id), glim = !!account.session && snapshotUnlocked(account, id, true);   // (signed out, nothing is found, cleared or unlocked: the list is the places alone)
      // active: purged but not discovered (the loot is held), then discovered and glimpsed, then discovered only, then glimpsed only
      if (purged && !disc) active.push({ r, g: 1 });
      else if (purged) completed.push(r);
      else if (disc && glim) active.push({ r, g: 2 });
      else if (glim) active.push({ r, g: 4 });
      else if (disc) active.push({ r, g: 3 });
      else available.push(r);
    }
    active.sort((x, y) => x.g - y.g || x.r.d - y.r.d);
    if (sort === 'time') completed.sort((x, y) => ((foundAt.get(x.l.id) ?? '') < (foundAt.get(y.l.id) ?? '') ? 1 : -1));
    return { available, active: active.map((a) => a.r), completed };
  }, [rows, visited, cleared, account.unlocked, account.cleared, account.session, sort, foundAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const availWin = useFiveWindow(sections.available.length, sections.available);
  const activeWin = useFiveWindow(sections.active.length, sections.active);
  const doneWin = useFiveWindow(sections.completed.length, sections.completed);

  const selectedRow = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    // keep the chosen row in view inside the list itself. (scrollIntoView would also scroll the whole page: on a phone, where the list sits below
    // the map, tapping a place on the map threw the page down to the list and the card on the map was left out of sight.)
    const row = selectedRow.current;
    if (!row) return;
    let box: HTMLElement | null = row.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    if (!box) return;
    const r = row.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.top < b.top) box.scrollTop -= b.top - r.top;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
  }, [selectedId]);

  /** The rows of a list; the active list also shows whether the snapshot of each place has been unlocked (in the others it is plain: a completed place has been, an available one has not). */
  const renderRows = (list: typeof rows, showLock = false) => (
    <>
      {list.map(({ l, d }) => (
          <li key={l.id} ref={l.id === selectedId ? selectedRow : null} className="rm-row-li">
            <button type="button" className={`rm-row ${l.id === selectedId ? 'rm-row-selected' : ''}`} onClick={() => onSelect(l.id)}>
              <span className={`rm-row-icon${visited.has(l.id) ? ' rm-icon-filled' : ''}`} dangerouslySetInnerHTML={{ __html: iconHtmlFor(l.id, placeIcon(l.icon)) }} />
              <span className="rm-row-text">
                <b>{l.name}{cleared.has(l.id) ? <em className="rm-tag"> [CLEARED]</em> : visited.has(l.id) ? <em className="rm-tag"> [DISCOVERED]</em> : null}{showLock && <LockIcon open={snapshotUnlocked(account, l.id, true)} />}</b>
                <i>{subtitle(l)}</i>
                {!cleared.has(l.id) && <small>{enemiesLine(l, (account.home?.changes ?? 0) <= 3)} · loot: {lootSummary(raidFor(l, (account.home?.changes ?? 0) <= 3))}</small>}
                {cleared.has(l.id) && !visited.has(l.id) && waitingLine(account.waiting.get(l.id)) && <small className="rm-waiting">HELD: {waitingLine(account.waiting.get(l.id))}</small>}
              </span>
              <span className="rm-row-dist">{miles(d)}</span>
            </button>
            {onVacation && vacation?.ready && cleared.has(l.id) && vacation.choices.find((c) => c.placeId === l.id) && (
              <VacationCog name={l.name} onClick={() => onVacation(vacation.choices.find((c) => c.placeId === l.id) as VacationChoice)} />
            )}
          </li>
        ))}
    </>
  );
  if (!region) return <p className="rm-empty">No missions yet. Pick a place to scan the wasteland.</p>;

  return (
    <div>
      <p className="rm-foundline"><span>LANDMARKS</span> <b>{locations.length}</b></p>
      <CategoryChips counts={counts} hidden={hidden} onToggle={onToggleCategory} />
      {account.session && <AtlasBox account={account} metro={atlasMetro ?? null} on={atlasOn} onToggle={onToggleAtlas} placed={atlasCount} />}
      <h3 className="rm-mission-head">AVAILABLE ({sections.available.length})</h3>
      <ul className="rm-list rm-mission-list" ref={availWin.ref} style={availWin.style}>
        {renderRows(sections.available)}
        {sections.available.length === 0 && <li className="rm-empty">Nothing new here. Turn a category back on.</li>}
      </ul>
      <h3 className="rm-mission-head">ACTIVE ({sections.active.length})</h3>
      <ul className="rm-list rm-mission-list" ref={activeWin.ref} style={activeWin.style}>
        {renderRows(sections.active, true)}
        {sections.active.length === 0 && <li className="rm-empty">Nothing under way.</li>}
      </ul>
      <h3 className="rm-mission-head">COMPLETED ({sections.completed.length})</h3>
      {sections.completed.length > 1 && (
        <div className="rm-sort-toggle" role="group" aria-label="Order of the completed missions">
          <button type="button" className={sort === 'dist' ? 'on' : ''} aria-pressed={sort === 'dist'} onClick={() => setSort('dist')}>DIST</button>
          <button type="button" className={sort === 'time' ? 'on' : ''} aria-pressed={sort === 'time'} onClick={() => setSort('time')}>TIME</button>
        </div>
      )}
      <ul className="rm-list rm-mission-list" ref={doneWin.ref} style={doneWin.style}>
        {renderRows(sections.completed)}
        {sections.completed.length === 0 && <li className="rm-empty">Nothing completed yet.</li>}
      </ul>
    </div>
  );
}

/** A list that shows five rows at a time and scrolls through the rest, the fifth cut off a little to show there is more. */
function useFiveWindow(count: number, key: unknown) {
  const ref = useRef<HTMLUListElement | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const ul = ref.current;
    if (!ul) return;
    const measure = () => {
      const items = Array.from(ul.children) as HTMLElement[];
      if (count <= 5 || items.length < 5) { setHeight(null); return; }
      const h = Math.ceil(items[3].getBoundingClientRect().bottom - items[0].getBoundingClientRect().top + items[4].getBoundingClientRect().height * 0.55);
      setHeight((prev) => (prev !== null && Math.abs(prev - h) < 2 ? prev : h));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(ul);
    return () => ro.disconnect();
  }, [count, key]);
  return { ref, style: height ? { height } : undefined };
}

/** The Data tab: credits, and every place found, newest first; a place opens on the map, and an unlocked snapshot opens ready to play. */
export function AccountPanel({ account, metroRows, onChangeHome, onAccount }: {
  account: Account;
  onChangeHome: () => void;
  /** How far along each metro is: the places looted out of the places that count, and whether it is cleared. */
  metroRows: { id: string; name: string; done: number; total: number; cleared: boolean }[];
  onAccount: () => void;
}) {
  /** The "spend this loot?" question that is open, if any. */
  const [ask, setAsk] = useState<{ kind: 'stimpak' | 'time'; id: string } | { kind: 'gun'; id: WeaponClass } | null>(null);
  // the trade board: three offers each for stim paks and Legendary Time, each bought once, the board changing every four hours
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setClock(Date.now()), 30_000); return () => window.clearInterval(id); }, []);
  const board = tradeWindow(clock);
  const [bought, setBought] = useState<Set<string>>(new Set());
  const refreshBought = () => { if (account.session) void loadTradesBought(board).then(setBought); };
  useEffect(refreshBought, [board, account.session?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // the tier of each class of gun to take into battle (chosen by scrolling the gun's bubble)
  const who = account.session?.user.id;
  const [equipped, setEquipped] = useState<Equipped>(() => loadEquipped(who));
  useEffect(() => { setEquipped(loadEquipped(who)); }, [who]);
  const equip = (cls: WeaponClass, tier: 1 | 2 | 3 | 4 | 5) => { const next = { ...equipped, [cls]: tier }; setEquipped(next); saveEquipped(who, next); };
  const [callsign, setCallsign] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const signedInId = account.session?.user.id;
  useEffect(() => {
    let off = false;
    if (signedInId) void myCallsign().then((c) => { if (!off) setCallsign(c); });
    else setCallsign(null);
    return () => { off = true; };
  }, [signedInId]);

  if (!account.session) {
    return (
      <div className="rm-acct">
        <p>Sign in to keep your record: the places you have found, the snapshots you have unlocked, your credits and where you left the map. It follows you to any device.</p>
        <button type="button" className="rm-btn" onClick={onAccount}>SIGN IN</button>
        <LegalLinks />
      </div>
    );
  }

  const level = levelInfo(account.points);
  return (
    <div className="rm-acct">
      <div className="rm-level">
        <div className="rm-level-head"><b>LEVEL {level.level}</b><span>{level.into} / {level.needed} XP</span></div>
        <div className="rm-level-bar" role="progressbar" aria-valuemin={0} aria-valuemax={level.needed} aria-valuenow={level.into} aria-label={`Progress to level ${level.level + 1}`}>
          <div style={{ width: `${Math.min(100, Math.round((level.into / level.needed) * 100))}%` }} />
        </div>
      </div>
      <div className="rm-acct-who">
        <span>{account.email}{callsign && <small className="rm-acct-callsign">{callsign}</small>}</span>
        <span className="rm-acct-who-buttons">
          <button type="button" className="rm-btn rm-btn-ghost rm-edit-icon" aria-label="Edit callsign, email and passcode" title="Edit" onClick={() => setEditing((v) => !v)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg></button>
          <button type="button" className="rm-btn rm-btn-ghost" onClick={() => void signOut()}>SIGN OUT</button>
        </span>
      </div>
      {editing && <AccountEdit account={account} callsign={callsign} onChangeHome={onChangeHome} onDone={(changed) => { setEditing(false); if (changed) { void myCallsign().then(setCallsign); void account.refresh(); } }} />}
      <div className="rm-acct-credits rm-acct-home">
        <div className="rm-acct-homebox">{account.home?.address ? <>{account.home.vaultNumber !== undefined && <b className="rm-acct-vaultno">VAULT {String(account.home.vaultNumber).padStart(4, '0')}</b>}<span>{account.home.address}</span></> : <span>Home not set</span>}</div>
        {!account.home?.address && <button type="button" className="rm-btn rm-btn-ghost" onClick={onChangeHome}>SET HOME</button>}
      </div>
      <div className="rm-acct-credits rm-acct-capsrow">
        <div><b className="rm-caps-big"><CapIcon />{account.credits === null ? '…' : (caps(account.credits) + account.loose).toLocaleString('en-US')}</b></div>
      </div>
      <Packs onBought={() => void account.refresh()} />

      <h3>LOOT</h3>
      <div className="rm-loot-screen" role="table" aria-label="Loot" title={`Storage holds ${LOOT_CAP} of each`}>
        {[LOOT_TYPES.slice(0, 6), LOOT_TYPES.slice(6, 12)].map((col, i) => (
          <div key={i} className="rm-loot-col" role="rowgroup">
            {col.map((l) => (
              <div key={l.id} role="row" className={`rm-loot-line${(account.loot[l.id] ?? 0) === 0 ? ' rm-loot-none' : ''}${(account.loot[l.id] ?? 0) >= LOOT_CAP ? ' rm-loot-full' : ''}`}>
                <span role="cell">{l.name.toUpperCase()}</span><b role="cell">{String(account.loot[l.id] ?? 0).padStart(2, '0')}</b>
              </div>
            ))}
          </div>
        ))}
      </div>
      {metroRows.length > 0 && (
        <>
          <h3>METROS CLEARED</h3>
          <ul className="rm-metro-progress">
            {metroRows.map((m) => (
              <li key={m.id} className={m.cleared ? 'rm-metro-done' : ''}>
                <span>{m.name}{m.cleared ? ' [CLEARED]' : ''}</span>
                <b>{m.cleared ? m.total : Math.min(m.done, m.total)}/{m.total}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>STIM PAKS: {account.stimpaks}</h3>
      <ul className="rm-arsenal">
        {offersFor('stimpak', board).filter((t) => !bought.has(`stimpak:${t.id}`)).map((t) => (
          <li key={t.id} className="rm-trade-row">
            <span className="rm-trade-icon"><StimpakIcon /></span>
            <button type="button" className={`rm-btn rm-btn-ghost rm-arsenal-buy${bought.has(`stimpak:${t.id}`) ? ' spent' : ''}`} disabled={bought.has(`stimpak:${t.id}`)} onClick={() => setAsk({ kind: 'stimpak', id: t.id })}>
              {describeBag(t.cost as LootBag).toUpperCase()}
            </button>
          </li>
        ))}
      </ul>
      {offersFor('stimpak', board).every((t) => bought.has(`stimpak:${t.id}`)) && <p className="rm-trade-out">Trader is all out. Wander back in a few hours.</p>}
      <h3>JET: {account.legendaryTime}</h3>
      <ul className="rm-arsenal">
        {offersFor('time', board).filter((t) => !bought.has(`time:${t.id}`)).map((t) => (
          <li key={t.id} className="rm-trade-row">
            <span className="rm-trade-icon"><InhalerIcon /></span>
            <button type="button" className={`rm-btn rm-btn-ghost rm-arsenal-buy${bought.has(`time:${t.id}`) ? ' spent' : ''}`} disabled={bought.has(`time:${t.id}`)} onClick={() => setAsk({ kind: 'time', id: t.id })}>
              {describeBag(t.cost as LootBag).toUpperCase()}
            </button>
          </li>
        ))}
      </ul>
      {offersFor('time', board).every((t) => bought.has(`time:${t.id}`)) && <p className="rm-trade-out">Trader is all out. Wander back in a few hours.</p>}
      <h3>GUNS</h3>
      <ul className="rm-arsenal">
        {WEAPON_CLASS_IDS.map((cls) => (
          <li key={cls}>
            <div className="rm-arsenal-head"><span>{WEAPON_CLASSES[cls].label.toUpperCase()}</span></div>
            <GunPicker cls={cls} owned={account.arsenal[cls]} chosen={equipped[cls]} loot={account.loot} onEquip={(t) => equip(cls, t)} onUnlock={() => setAsk({ kind: 'gun', id: cls })} />
          </li>
        ))}
      </ul>

      {ask && (() => {
        const failed = (reason?: string) => (reason === 'bought' ? 'THAT TRADE IS SPENT UNTIL THE BOARD CHANGES.' : reason === 'full' ? 'YOU CAN HOLD AT MOST 99.' : reason === 'loot' ? 'NOT ENOUGH LOOT OR CAPS.' : 'THAT DID NOT GO THROUGH. NOTHING WAS SPENT.');
        if (ask.kind === 'gun') {
          const next = nextWeapon(account.arsenal, ask.id);
          if (!next) return null;
          return (
            <ConfirmSpend
              title={account.arsenal[ask.id] === 0 ? 'UNLOCK A GUN' : 'UPGRADE A GUN'} what={next.name.toUpperCase()} cost={next.recipe} have={account.loot} verb={account.arsenal[ask.id] === 0 ? 'UNLOCK' : 'UPGRADE'}
              onClose={() => setAsk(null)}
              caps={caps(account.credits ?? 0) + account.loose} onConfirm={async (_q, pay) => { const r = await craftWeapon(ask.id, pay); if (r.ok && r.tier) equip(ask.id, r.tier as 1 | 2 | 3 | 4 | 5); await account.refresh(); return r.ok ? null : failed(r.reason); }}
            />
          );
        }
        const trade = (ask.kind === 'time' ? TIME_TRADES : STIMPAK_TRADES).find((t) => t.id === ask.id);
        if (!trade) return null;
        const owned = ask.kind === 'time' ? account.legendaryTime : account.stimpaks;
        return (
          <ConfirmSpend
            title={ask.kind === 'time' ? 'BUY JET' : 'BUY A STIM PAK'} what={ask.kind === 'time' ? 'JET' : 'STIM PAK'} cost={trade.cost as LootBag} have={account.loot}
            max={1} owned={owned} verb="BUY" caps={caps(account.credits ?? 0) + account.loose}
            onClose={() => setAsk(null)}
            onConfirm={async (qty, pay) => { const r = await (ask.kind === 'time' ? tradeTime : tradeStimpak)(trade.id, qty, pay); await account.refresh(); refreshBought(); return r.ok ? null : failed(r.reason); }}
          />
        );
      })()}

      <LegalLinks />
      <DeleteLine balance={account.credits ?? 0} />
    </div>
  );
}

export function SharePanel({ query, look, account, mapPoster, atlasFocus, onOpenPlace }: { onOpenPlace?: (it: GalleryItem) => void; atlasFocus?: AtlasFocus | null; query: string; look: LookId; account: Account; mapPoster: () => MapPosterInput | null }) {
  const [copied, setCopied] = useState(false);
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState('');
  const link = query ? buildShareUrl({ query, look }) : '';
  const say = (text: string) => { setNote(text); window.setTimeout(() => setNote(''), 3000); };
  const fileName = `${(query || 'wasteland').split(',')[0].replace(/[^A-Za-z0-9]+/g, '-')}-wastelandmaps.png`;
  /** SAVE MAP and PRINT: the map as it is on the screen, inside the Pip-Boy shell. */
  const save = async () => {
    setWorking(true);
    try { const input = mapPoster(); if (!input) { say('Move the map a little first'); return; } await saveImage(await renderMapPoster(input), fileName, query); }
    catch { say('That could not be saved'); } finally { setWorking(false); }
  };
  const print = async () => {
    setWorking(true);
    try { const input = mapPoster(); if (!input) { say('Move the map a little first'); return; } await printImage(await renderMapPoster(input)); }
    catch { say('That could not be printed'); } finally { setWorking(false); }
  };
  /** SHARE LINK: the link is copied and the share menu opens. */
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { /* the share menu may still do it */ }
    void shareMapView({ query, look });
  };
  return (
    <div className="rm-share">
      <div className="rm-row-buttons">
        <button type="button" className="rm-btn" disabled={!link} onClick={copy}>{copied ? 'LINK COPIED' : 'SHARE LINK'}</button>
        <button type="button" className="rm-btn" disabled={!link || working} onClick={() => void print()}>PRINT</button>
        <button type="button" className="rm-btn" disabled={!link || working} onClick={() => void save()}>{working ? 'WORKING…' : 'SAVE MAP'}</button>
      </div>
      {note && <p className="rm-fine" role="status">{note}</p>}
      <Gallery account={account} onNow={() => undefined} onOpenPlace={onOpenPlace} />
      <p className="rm-fine">
        Map imagery belongs to Google and is for your own use; WastelandMaps is an unofficial fan project and is not affiliated with any game publisher or developer.
      </p>
      {account.session
        ? <AtlasProgress focus={atlasFocus ?? null} between={<Leaderboard account={account} />} />
        : <><h3>PROGRESS: ATLAS</h3><p className="rm-empty">Sign in to see your progress.</p><Leaderboard account={account} /></>}
    </div>
  );
}

/** Project: Atlas of the metro on the map: how many addresses other survivors have rendered here, and the one-time unlock of all of them. */
function AtlasBox({ account, metro, on, onToggle, placed }: { account: Account; metro: { id: string; name: string } | null; on: boolean; onToggle: () => void; placed: number }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const unlocked = !!metro && account.metros.has(metro.id);
  const [asking, setAsking] = useState(false);
  const enough = (account.credits ?? 0) >= METRO_COST;
  const confirmUnlock = async () => {
    setBusy(true);
    setNote('');
    if (!metro) return;
    const result = await atlasUnlock(metro.id);
    setNote(result === 'no_credits' ? `You need ${caps(METRO_COST)} caps.` : result === 'error' ? 'That did not go through. Nothing was charged.' : '');
    setBusy(false);
    setAsking(false);
    await account.refresh();
    if (result !== 'no_credits' && result !== 'error' && !on) onToggle();   // (bought: and shown)
  };
  return (
    <div className="rm-atlas">
      <h3>PROJECT: ATLAS{metro ? ` · ${metro.name.toUpperCase()}` : ''}</h3>
      {!unlocked && metro && <p className="rm-fine">Reveals all locations that any wandering traveler of this city's wastes has discovered.</p>}
      <div className="rm-atlas-row">
        <button type="button" role="switch" aria-checked={unlocked && on} aria-label="Project: Atlas" className={`rm-switch${unlocked && on ? ' on' : ''}${metro ? '' : ' dim'}`} disabled={busy || !metro} onClick={() => (unlocked ? onToggle() : setAsking(true))}><span className="rm-switch-knob" /></button>
        {!unlocked && metro && <span className="rm-atlas-price"><Caps n={caps(METRO_COST)} /></span>}
      </div>
      {asking && !unlocked && metro && (
        <div className="rm-atlas-ask" role="alertdialog" aria-label="Unlock Project: Atlas">
          <p>Spend <b><Caps n={caps(METRO_COST)} /></b> caps to unlock Project: Atlas for {metro.name}?{enough ? '' : <> You have <Caps n={caps(account.credits ?? 0) + account.loose} />: buy a pack to get more.</>}</p>
          <div className="rm-row-buttons">
            <button type="button" className="rm-btn" disabled={busy || !enough} onClick={() => void confirmUnlock()}>{busy ? 'WORKING…' : 'UNLOCK'}</button>
            <button type="button" className="rm-btn rm-btn-ghost" disabled={busy} onClick={() => setAsking(false)}>CANCEL</button>
          </div>
        </div>
      )}
      {unlocked && metro && <p className="rm-fine">{on ? 'Unlocked. Every address mapped by any user in this metro is now on your map and available to view and loot.' : `Now only showing pre-plotted locations in this metro. Turn on to see all user-mapped locations (${placed.toLocaleString('en-US')} place${placed === 1 ? '' : 's'}).`}</p>}
      {note && <p className="rm-account-note">{note}</p>}
    </div>
  );
}

/** The last line of the Data tab: delete the account, after a warning and a confirmation. They can sign up again with the same email afterwards. */
function DeleteLine({ balance }: { balance: number }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  if (!asking) {
    return <p className="rm-delete-line"><button type="button" onClick={() => setAsking(true)}>Delete my account</button></p>;
  }
  return (
    <div className="rm-delete-confirm" role="alertdialog" aria-label="Delete my account">
      <p><b>Delete your account?</b> You will lose all your progress: the places you have found, your level and XP, your caps, loot and guns, your home and your own places. {balance > 0 ? <>You will lose your {caps(balance)} caps. </> : null}This cannot be undone. You can sign up again with the same email, but you will start from the beginning. For safety we will email you a link: the account is deleted only if you open it.</p>
      <div className="rm-row-buttons">
        <button
          type="button" className="rm-btn rm-danger" disabled={busy || sent}
          onClick={async () => {
            setBusy(true);
            const r = await requestDeleteAccount();
            if (r === 'immediate') { const ok = await deleteAccount(); if (!ok) { setNote('The account could not be deleted. Try again in a moment.'); setBusy(false); } return; }
            if (r === 'sent') { setSent(true); setNote('WE EMAILED YOU A LINK. OPEN IT TO FINISH DELETING YOUR ACCOUNT. IF YOU DO NOT OPEN IT, NOTHING CHANGES.'); } else setNote(r);
            setBusy(false);
          }}
        >
          {busy ? 'SENDING…' : sent ? 'EMAIL SENT' : 'CONFIRM'}
        </button>
        <button type="button" className="rm-btn rm-btn-ghost" disabled={busy} onClick={() => setAsking(false)}>CANCEL</button>
      </div>
      {note && <p className="rm-account-note">{note}</p>}
    </div>
  );
}

/** The privacy policy and support links: shown on the Data tab signed in or not. */
function LegalLinks() {
  return (
    <p className="rm-fine rm-privacy-line"><a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noreferrer">Privacy policy</a> · <a href="https://wastelandmaps.com/support.html" target="_blank" rel="noopener noreferrer">Support</a> · <a href={`${import.meta.env.BASE_URL}age-rating.html`} target="_blank" rel="noreferrer">Age suitability</a></p>
  );
}

/** Buying caps: one button under the balance, which opens the three packs in a popup (the website's payment page, or the App Store's own purchase in the iPhone app). */
function Packs({ onBought }: { onBought: () => void }) {
  const [open, setOpen] = useState(false);
  // wide desktop: the popup is over the map; in the app (and on a phone's browser): over the spot that was tapped
  const [anchor, setAnchor] = useState<'map' | { x: number; y: number } | undefined>(undefined);
  if (!purchasesAvailable()) {
    return <p className="rm-fine">Caps cannot be bought inside the app yet. The ones you have, and the free ones from levelling up, work here.</p>;
  }
  return (
    <div>
      <button type="button" className="rm-btn rm-btn-ghost rm-trade-money" onClick={(e) => { const wide = window.matchMedia('(min-width: 961px) and (pointer: fine)').matches && !isNative(); const upright = window.matchMedia('(orientation: portrait)').matches; if (upright) document.querySelector('.rm-screen')?.scrollIntoView({ block: 'start' }); setAnchor(wide || upright ? 'map' : { x: e.clientX, y: e.clientY }); setOpen(true); }}>TRADE PRE-WAR MONEY</button>
      {open && <BuyCaps title="TRADE PRE-WAR MONEY" anchor={anchor} onClose={() => setOpen(false)} onBought={onBought} />}
    </div>
  );
}

/** What a gun's number says in the bubble: how hard it hits, and how many rounds before it has to be reloaded (or its whole supply, for the launchers). */
const ammoOf = (w: Weapon): number => magazineOf(w) || w.ammo || 0;

/**
 * One class of gun, as a single bubble with an up and a down arrow beside it. The gun in it is the one that goes into the next battle; arrow up brings up the next
 * better gun in the class and arrow down the one before it. A gun that is owned is chosen as soon as it is shown; one that is not shows what it costs (bright if
 * there is enough loot, dim if not) with a button to unlock it. A gun cannot be unlocked before the one under it.
 */
/** The small hand-free picture of a gun, at the right of its card (nothing if there is none for it). */
function GunIcon({ id, dim }: { id: string; dim: boolean }) {
  const [ok, setOk] = useState(true);
  return ok ? <img className={`rm-gun-img${dim ? ' dim' : ''}`} src={`${import.meta.env.BASE_URL}raid/gunicons/${id}.webp`} alt="" draggable={false} onError={() => setOk(false)} /> : null;
}
function GunPicker({ cls, owned, chosen, loot, onEquip, onUnlock }: { cls: WeaponClass; owned: number; chosen?: number; loot: Account['loot']; onEquip: (tier: 1 | 2 | 3 | 4 | 5) => void; onUnlock: () => void }) {
  const best = Math.max(1, owned);
  const [shown, setShown] = useState<number>(Math.max(1, Math.min(chosen ?? best, best)));
  // a gun that has just been unlocked is shown
  const lastOwned = useRef(owned);
  useEffect(() => { if (owned > lastOwned.current) setShown(owned); lastOwned.current = owned; }, [owned]);
  const w = weaponAt(cls, shown as 1 | 2 | 3 | 4 | 5);
  const have = shown <= owned;
  const go = (to: number) => {
    const t = Math.max(1, Math.min(5, to));
    if (t === shown) return;
    setShown(t);
    if (t <= owned) onEquip(t as 1 | 2 | 3 | 4 | 5);
  };
  const next = shown === owned + 1;
  const affordable = canAfford(loot, w.recipe);
  const swipe = useRef<number | null>(null);
  return (
    <div className="rm-gun" role="group" aria-label={`${WEAPON_CLASSES[cls].label}: ${w.name}`}>
      <div
        className={`rm-gun-card${have ? ' have' : affordable && next ? ' can' : ' dim'}`}
        onPointerDown={(e) => { swipe.current = e.clientY; }}
        onPointerUp={(e) => { const y0 = swipe.current; swipe.current = null; if (y0 === null) return; const d = e.clientY - y0; if (Math.abs(d) > 28) go(shown + (d < 0 ? 1 : -1)); }}
        title={w.real}
      >
        <div className="rm-gun-main">
          <div className="rm-gun-name"><b>{w.name.toUpperCase()}</b>{have && shown === (chosen ?? best) ? <span>EQUIPPED</span> : null}</div>
          <div className="rm-gun-stats"><span>DAM <b>{w.damage}</b></span><span>AMMO <b>{ammoOf(w)}</b></span><span>TIER <b>{shown}</b></span></div>
          {!have && (
            <div className="rm-gun-cost">
              <span>{describeBag(w.recipe).toUpperCase()}</span>
              {next
                ? <button type="button" className="rm-btn rm-btn-ghost rm-arsenal-buy" disabled={!affordable} onClick={onUnlock}>{owned === 0 ? 'UNLOCK' : 'UPGRADE'}</button>
                : <small>UNLOCK {weaponAt(cls, (shown - 1) as 1 | 2 | 3).name.toUpperCase()} FIRST</small>}
            </div>
          )}
        </div>
        <GunIcon id={w.id} dim={!have} />
      </div>
      <div className="rm-gun-arrows">
        <button type="button" aria-label="Next gun up" disabled={shown >= 5} onClick={() => go(shown + 1)}>▲</button>
        <button type="button" aria-label="Gun below" disabled={shown <= 1} onClick={() => go(shown - 1)}>▼</button>
      </div>
    </div>
  );
}
