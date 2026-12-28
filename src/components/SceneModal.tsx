import { useEffect, useMemo, useRef, useState } from 'react';
import { CRYSTAL_RESTING, CRYSTAL_TODAY, isKept, streetPhoto } from '../lib/streetCache';
import Caps from './Caps';
import CogSpinner from './CogSpinner';
import LockIcon from './LockIcon';
import BuyCaps from './BuyCaps';
import { accountsEnabled, caps, checkAddress, vacationPicture, type Account } from '../lib/account';
import { waitingLine } from '../lib/waitingLoot';
import { freeRenderFor } from '../lib/renders';
import { usePaidRender } from '../lib/usePaidRender';
import { findSnapshot, type Snapshot } from '../lib/snapshot';
import { sourceLabel } from '../../supabase/functions/_shared/photoSources';
import { streetViewAvailable, streetViewPictureUrl } from '../lib/addressSearch';
import { isFlooded, loadFlood } from '../lib/flood';
import { isIrradiated } from '../lib/zones';
import { manualBefore } from '../lib/manualSources';
import { describeSpot, hashString, subtitle, type PlaceInhabitants, type Spot } from '../lib/wasteland';
import type { LookId } from '../lib/looks';
import BlowApart, { blastSeen } from './BlowApart';
import RaidScreen from './RaidScreen';
import ProjectorDown from './ProjectorDown';
import { buzz } from '../lib/haptics';
import VaultHome, { type VacationChoice, type VacationOffer } from './VaultHome';
import VacationCog from './VacationCog';
import { spawnsForSpot, spawnsAreMarked } from '../lib/raid/spawnData';
import { fetchSpawnTags } from '../lib/raid/spawnTags';
import type { Spawns } from '../lib/raid/engine';
import LoadBar from './LoadBar';
import { lootSummary, planEnemies, type RaidPlan } from '../lib/raid/raid';
import { lootName } from '../lib/raid/loot';

type Tab = 'scene' | 'snapshot';

/**
 * A look at one place, wasteland style: a drawn scene of what the place was (always there), and the SNAPSHOT: the real photograph of the place,
 * blown apart to reveal it destroyed, game-style. Seven famous landmarks have a snapshot everyone can see. For any other place with a free
 * photo it is locked until someone spends a credit; the real photo stays hidden until then.
 */
export default function SceneModal({ vacation, onVacation, zones = [], startOn = 'scene', startRaid = false, spot, regionName, visited, account, plan, raid, sound, metroId, onAccount, onClose }: {
  /** What the home vault needs to offer vacation vaults. */
  vacation?: VacationOffer;
  /** The cog beside CLEARED was pressed: ask about making this place a vacation vault. */
  onVacation?: (choice: VacationChoice) => void;
  /** The metro the map is showing: an address rendered here belongs to its atlas. */
  metroId?: string | null;
  /** The radiation clouds on the map. */
  zones?: { position: { lat: number; lng: number }; radiusMeters: number }[];
  /** Which tab opens first: the scene (the place's info), unless they asked for its snapshot (from the Data tab). */
  startOn?: 'scene' | 'snapshot';
  /** Go straight to the fight once the place's picture is ready ("clear the area now"). */
  startRaid?: boolean;
  spot: Spot; regionName: string; look: LookId; visited: boolean; account: Account; /** Who lives there now and what can be looted. */ plan?: PlaceInhabitants; /** The full raid on it (worth, waves, loot), when it can be raided. */ raid?: RaidPlan; level: number; sound: boolean; onAccount: () => void; onClose: () => void; /** Kept for callers; the message is shown over the picture now. */ onNeedDiscover?: () => void;
}) {
  const render = useMemo(() => freeRenderFor(spot.id), [spot.id]);
  // a permanent landmark: its free snapshot is opened with a tap and the blast watched (every time for a guest, once for a signed-in survivor) before CLEAR and LOOT show
  const userId = account.session?.user.id;
  const [freeOpened, setFreeOpened] = useState<string | null>(null);
  const [watched, setWatched] = useState<string | null>(null);
  const gated = !!render && !render.pristine;
  const freeSealed = gated && freeOpened !== spot.id && !blastSeen(userId, spot.id);
  const blastDone = !gated || watched === spot.id || blastSeen(userId, spot.id);
  const [tab, setTab] = useState<Tab>(startOn === 'snapshot' ? 'snapshot' : 'scene');
  const [raiding, setRaiding] = useState(false);
  /** The spots and person size tagged on this place's picture when it was made, asked for as a raid begins (the fight waits a moment for them). */
  const [tags, setTags] = useState<{ id: string; spawns: Spawns | null } | null>(null);
  useEffect(() => {
    if (!raiding) { setTags(null); return; }
    if (spawnsAreMarked(spot.id)) { setTags({ id: spot.id, spawns: null }); return; }
    let off = false;
    const timer = window.setTimeout(() => { if (!off) setTags({ id: spot.id, spawns: null }); }, 6000);
    void fetchSpawnTags(spot.id).then((s) => { if (!off) { window.clearTimeout(timer); setTags({ id: spot.id, spawns: s }); } });
    return () => { off = true; window.clearTimeout(timer); };
  }, [raiding, spot.id]);
  const [entering, setEntering] = useState(false);
  /** The loot waiting at this cleared place (for the CLEARED button), and whether it is being shown. */
  const [showWaiting, setShowWaiting] = useState(false);
  const waitingText = waitingLine(account.waiting.get(spot.id));
  const [buying, setBuying] = useState(false);
  // the photo search answers for one place at a time; until it answers for this one, we are still searching (the vault is made up: no photo)
  const [found, setFound] = useState<{ id: string; snapshot: Snapshot | null } | null>(null);
  const snapshot: Snapshot | null | 'searching' = spot.kind === 'vault' ? null : found?.id === spot.id ? found.snapshot : 'searching';
  const photo = snapshot !== null && snapshot !== 'searching' ? snapshot : null;
  // one of their own places: its snapshot is made from Street View, when there is a picture of it (asking is free)
  const personal = !!spot.personal;
  const [street, setStreet] = useState<{ id: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!spot.personal) return;
    let cancelled = false;
    void streetViewAvailable(spot.position).then((ok) => { if (!cancelled) setStreet({ id: spot.id, ok }); }, () => { if (!cancelled) setStreet({ id: spot.id, ok: false }); });
    return () => { cancelled = true; };
  }, [spot]);
  const [streetUrl, setStreetUrl] = useState<{ id: string; url: string | null } | null>(null);
  /** The street photograph for the replay: from this device's own keeping, or asked for once (and kept), within the gates. `note` says why a replay is not given. */
  const [beforeStreet, setBeforeStreet] = useState<{ id: string; url: string | null; note?: string } | null>(null);
  useEffect(() => {
    if (!spot.personal) return;
    let cancelled = false;
    // a photograph already kept on this device is not asked for again (nothing is asked of Google at all)
    void isKept(spot.id).then((kept) => {
      if (kept) { if (!cancelled) setStreetUrl({ id: spot.id, url: 'kept' }); return; }
      return streetViewPictureUrl(spot.position).then((url) => { if (!cancelled) setStreetUrl({ id: spot.id, url }); }, () => { if (!cancelled) setStreetUrl({ id: spot.id, url: null }); });
    });
    return () => { cancelled = true; };
  }, [spot]);
  // has anyone rendered this address already (then only the unlock is paid for), and is it theirs to see?
  const [address, setAddress] = useState<{ id: string; exists: boolean; owned: boolean } | null>(null);
  useEffect(() => {
    if (!spot.personal || !account.session) return;
    let cancelled = false;
    void checkAddress(spot.id.slice(3), !!spot.personal?.home).then((r) => { if (!cancelled) setAddress({ id: spot.id, ...r }); });
    return () => { cancelled = true; };
  }, [spot, account.session]);
  const rendered = address?.id === spot.id ? address : null;
  // an address from a city atlas this person bought (the map only lists an atlas's addresses for a metro they have unlocked): theirs to see, with no sealed notice, whether or not it is cleared
  const atlasOwned = !!spot.personal?.atlas && !!account.session;
  const homeOwned = !!spot.personal?.home && [...account.unlocked].some((k) => k.startsWith(`vault:${spot.id.slice(3)}:`));
  const streetState = !personal ? null : street?.id === spot.id ? (street.ok ? 'yes' : 'no') : 'checking';
  // no free photo of a place on the map: Street View can be the last resort, where Google has a picture of the spot (asking is free)
  const [streetCover, setStreetCover] = useState<{ id: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (personal || spot.kind === 'vault' || !spot.id.startsWith('wd:') || snapshot !== null || render) return;
    let cancelled = false;
    void streetViewAvailable(spot.position).then((ok) => { if (!cancelled) setStreetCover({ id: spot.id, ok }); });
    return () => { cancelled = true; };
  }, [spot, snapshot, render, personal]);
  const viaStreet = !personal && spot.id.startsWith('wd:') && snapshot === null && !render && streetCover?.id === spot.id && streetCover.ok;
  const searching = personal ? streetState === 'checking' : snapshot === 'searching' || (snapshot === null && spot.id.startsWith('wd:') && !render && streetCover?.id !== spot.id);
  // an address of a bought atlas costs nothing to open for the first time (and is then kept as theirs, in their gallery)
  const cost = personal ? (atlasOwned && !account.unlocked.has(spot.id) ? 0 : 4) : viaStreet ? 4 : 1;
  const home = !!spot.personal?.home;
  const seed = useMemo(() => hashString(spot.id), [spot.id]);
  const journal = useMemo(() => describeSpot(spot, regionName, plan), [spot, regionName, plan]);

  // the paid snapshot: for places with a freely licensed photo listed on Wikidata that are not among the free few
  // standing over one of the flooded patches: the render shows the flooding too
  const [floodedAt, setFloodedAt] = useState<{ id: string; flooded: boolean } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadFlood().then((byMetro) => { if (!cancelled) setFloodedAt({ id: spot.id, flooded: isFlooded(spot.position, Object.values(byMetro).flat()) }); });
    return () => { cancelled = true; };
  }, [spot]);
  const flooded = floodedAt?.id === spot.id && floodedAt.flooded;
  // standing under one of the radiation clouds: the render has the fallout haze and acid rain
  const irradiated = isIrradiated(spot.position, zones);
  const supplied = manualBefore(spot.id);
  const canPay = accountsEnabled && !render && ((spot.id.startsWith('wd:') && !!photo?.listed) || viaStreet || !!supplied || (personal && (streetState === 'yes' || !!rendered?.exists || homeOwned || atlasOwned || (streetState === 'no' && !spot.personal?.home))));
  const paid = usePaidRender(spot.id, spot.oldName ?? spot.name, account, canPay, personal ? { kind: spot.personal?.kind, metroId, home: !!spot.personal?.home, flooded, irradiated } : { metroId, flooded, irradiated, vault: spot.vault?.number, category: spot.kind, ...(viaStreet ? { streetView: true, lat: spot.position.lat, lng: spot.position.lng } : {}) }, !!rendered?.owned || homeOwned || (account.cleared.has(spot.id) && !account.noPhoto.has(spot.id))); // a cleared place was unlocked: its picture opens by itself
  const paidReady = paid.state.kind === 'ready' ? paid.state.render : null;
  const fileName = `${(spot.oldName ?? spot.name).replace(/[^A-Za-z0-9]+/g, '-')}-wastelandmaps.png`;
  // a vacation vault: its picture is the place with a vault door in it (made when it was unlocked)
  const vacationPlace = account.vacations.some((v) => v.placeId === spot.id);
  const [vacationUrl, setVacationUrl] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => {
    if (!vacationPlace) return;
    let off = false;
    void vacationPicture(spot.id).then((url) => { if (!off && url) setVacationUrl({ id: spot.id, url }); });
    return () => { off = true; };
  }, [vacationPlace, spot.id]);
  const vacationReveal = vacationPlace && vacationUrl?.id === spot.id ? { before: vacationUrl.url, after: vacationUrl.url, name: spot.name, file: `${spot.name.replace(/[^A-Za-z0-9]+/g, '-')}-vault-wastelandmaps.png`, pristine: true, credit: null } : null;
  const locked = canPay && !paidReady && !vacationPlace;
  // unlocked before: opening it again only fetches the picture, so there is no sealed notice, just the cog and the message
  const ownedAlready = !!rendered?.owned || homeOwned || account.unlocked.has(spot.id) || account.cleared.has(spot.id);
  // whether it is theirs is not known until the account's unlocks have loaded and (for an address) the check of it has answered: until then nothing says SEALED or offers to unlock
  // (it used to flash up for a snapshot that was paid for already, and then turn into the film being fetched)
  const ownershipKnown = !account.session || (account.credits !== null && (!personal || rendered !== null));

  // what the reveal plays between: the real photo, and the finished picture
  const reveal = vacationReveal ?? (paidReady?.rubble && personal ? { before: paidReady.url, after: paidReady.url, name: spot.name, file: fileName, pristine: true, credit: null } : render
    ? { before: render.before, after: render.url, name: render.name, file: `${render.name.replace(/[^A-Za-z0-9]+/g, '-')}-wastelandmaps.png`, pristine: !!render.pristine, credit: render.pristine ? null : { photo: render.photo, author: render.author, license: render.license, page: render.page } }
    : paidReady && personal ? (paidReady.before ? { before: paidReady.before, after: paidReady.url, name: spot.name, file: fileName, pristine: false, credit: paidReady.credit } : beforeStreet?.id === spot.id ? { before: beforeStreet.url ?? '', after: paidReady.url, name: spot.name, file: fileName, pristine: false, credit: paidReady.credit } : null)
    : paidReady && (photo || supplied) ? { before: photo?.imageUrl ?? supplied ?? '', after: paidReady.url, name: spot.name, file: fileName, pristine: false, credit: paidReady.credit } : null);

  // whether this address was already theirs when the card was opened (the replay's photograph is then only asked for within the gates; for a new address it is asked for and kept)
  const openedOwned = useRef<{ id: string; owned: boolean } | null>(null);
  if (ownershipKnown && personal && openedOwned.current?.id !== spot.id) openedOwned.current = { id: spot.id, owned: ownedAlready };
  const streetNeeded = personal && !!paidReady && !paidReady.before && !paidReady.rubble && streetUrl?.id === spot.id;
  useEffect(() => {
    if (!streetNeeded || !streetUrl) return;
    let cancelled = false;
    void streetPhoto(spot.id, openedOwned.current?.id === spot.id ? openedOwned.current.owned : true, () => Promise.resolve(streetUrl.url)).then((r) => {
      if (cancelled) return;
      setBeforeStreet({ id: spot.id, url: r.kind === 'photo' ? r.url : null, note: r.kind === 'cooling' ? CRYSTAL_RESTING : r.kind === 'limit' ? CRYSTAL_TODAY : undefined });
    });
    return () => { cancelled = true; };
  }, [streetNeeded, spot.id, streetUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  // look for the photo of the place (the famous few already come with their snapshot)
  useEffect(() => {
    if (spot.kind === 'vault' || !spot.oldName || render || spot.personal) return;
    let cancelled = false;
    findSnapshot(spot.position, spot.oldName, spot.id.startsWith('wd:') ? spot.id.slice(3) : undefined).then((s) => {
      if (!cancelled) setFound({ id: spot.id, snapshot: s });
    });
    return () => {
      cancelled = true;
    };
  }, [spot, render]);

  // "clear the area now": the fight starts by itself as soon as the picture it is played over is ready
  const autoRaided = useRef(false);
  useEffect(() => {
    if (startRaid && reveal && raid && !autoRaided.current && !account.cleared.has(spot.id)) { autoRaided.current = true; setRaiding(true); }
  }, [startRaid, reveal, raid, account.cleared, spot.id]);

  const [bootGaveUp, setBootGaveUp] = useState(false);
  const [bootSlow, setBootSlow] = useState(false);
  useEffect(() => { if (!startRaid) return; const t = window.setTimeout(() => setBootSlow(true), 9000); return () => window.clearTimeout(t); }, [startRaid]);
  useEffect(() => { if (!startRaid) return; const t = window.setTimeout(() => setBootGaveUp(true), 30_000); return () => window.clearTimeout(t); }, [startRaid]);
  /** Opened by CLEAR: the loading bar covers everything until the fight itself is on the screen (which then has its own bar while it gets ready). */
  const fightUp = raiding && !!reveal && !!raid && tags?.id === spot.id;
  const booting = !!startRaid && !account.cleared.has(spot.id) && !fightUp && !bootGaveUp;

  // a snapshot that has just been unlocked opens by itself
  useEffect(() => {
    // only a snapshot that has just been paid for opens by itself; one that was already theirs waits for the SNAPSHOT button
    if (paidReady && paid.state.kind === 'ready' && paid.state.fresh) setTab('snapshot');
  }, [paidReady, paid.state]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !raiding) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, raiding]);
  // A tap outside the card closes it, but only a tap that started there, and never while a fight is starting or on (a stray second tap while the fight got ready threw people back to the map)
  const downOutside = useRef(false);

  const snapshotAvailable = !!render || canPay || !!paidReady || !!vacationReveal;

  return (
    <div className="rm-modal" role="dialog" aria-modal="true" aria-label={spot.name} onPointerDown={(e) => { downOutside.current = e.target === e.currentTarget; }} onClick={(e) => { if (downOutside.current && e.target === e.currentTarget && !raiding && !booting) onClose(); }}>
      <div className={`rm-modal-card${tab === 'snapshot' ? ' rm-modal-wide' : tab === 'scene' ? ' rm-modal-scene' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="rm-modal-head">
          <div>
            <h2>{spot.name}</h2>
            <p>{spot.kind === 'vault' ? 'A sealed vault' : spot.personal ? spot.personal.address : subtitle(spot)}{visited || spot.personal?.saved ? ' · DISCOVERED' : ''}</p>
          </div>
          <button type="button" className="rm-btn rm-btn-ghost" onClick={onClose} aria-label="Close">CLOSE</button>
        </div>

        <div className="rm-modal-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'scene'} className={tab === 'scene' ? 'on' : ''} onClick={() => { buzz('tick'); setTab('scene'); }}>SCENE</button>
          <button
            type="button" role="tab" aria-selected={tab === 'snapshot'} className={`rm-tab-render${tab === 'snapshot' ? ' on' : ''}`}
            disabled={!snapshotAvailable} onClick={() => { buzz('tick'); setTab('snapshot'); }}
            title={snapshotAvailable ? 'The place as it is now' : searching ? 'Looking for a picture of the place' : personal ? 'No Street View picture of this place' : 'No free photo of this place to make a snapshot from'}
          >
            {!render && searching ? 'SNAPSHOT…' : snapshotAvailable ? <>SNAPSHOT <LockIcon open={!locked} /></> : 'NO SNAPSHOT'}
          </button>
          {onVacation && vacation?.ready && vacation.choices.find((c) => c.placeId === spot.id) && (
            <VacationCog name={spot.name} onClick={() => onVacation(vacation.choices.find((c) => c.placeId === spot.id) as VacationChoice)} />
          )}
          {reveal && raid && blastDone && (
            <button type="button" className={`rm-tab-loot${!home && account.cleared.has(spot.id) && waitingText ? ' waiting' : ''}${!home && account.cleared.has(spot.id) && !waitingText ? ' rm-tab-loot-done' : ''}`} disabled={account.cleared.has(spot.id) && !home && !waitingText} onClick={() => (home && account.cleared.has(spot.id) ? setEntering(true) : account.cleared.has(spot.id) ? setShowWaiting((x) => !x) : setRaiding(true))} title={home && account.cleared.has(spot.id) ? 'Go into your home vault' : account.cleared.has(spot.id) ? (waitingText ? 'Cleared: see the loot waiting for you' : 'Already cleared') : 'Clear out what lives there (the loot is yours once you have discovered the place)'}>{home && account.cleared.has(spot.id) ? 'ENTER' : account.cleared.has(spot.id) ? 'CLEARED' : 'CLEAR'}</button>
          )}
        </div>

        {showWaiting && waitingText && <p className="rm-waiting rm-waiting-panel">LOOT WAITING FOR YOU: {waitingText}. DISCOVER THIS PLACE IN PERSON TO PICK IT UP.</p>}

        {/* the scene tab is the story, the enemies and the loot: the picture belongs to the snapshot tab */}
        <div className={`rm-modal-view${tab === 'scene' ? ' rm-modal-view-hidden' : ''}`}>
          {tab === 'snapshot' && reveal && freeSealed && (
            <div className="rm-locked">
              <b>SNAPSHOT SEALED</b>
              <p>This landmark's snapshot is free. Unlock it and the photograph of the place is blown apart before your eyes, leaving it as it is now: collapsed, burnt and overgrown.</p>
              <button type="button" className="rm-btn" onClick={() => setFreeOpened(spot.id)}>UNLOCK FOR FREE</button>
            </div>
          )}
          {tab === 'snapshot' && reveal && !freeSealed && (
            <BlowApart onSeen={() => setWatched(spot.id)} sound={sound} pristine={reveal.pristine} key={reveal.after} beforeUrl={reveal.before} afterUrl={reveal.after} name={reveal.name} file={reveal.file} seed={seed} seenId={spot.id} seenUser={account.session?.user.id} discovered={reveal.pristine || home ? null : paidReady?.discovered ?? null} />
          )}
          {tab === 'snapshot' && reveal && !freeSealed && personal && beforeStreet?.id === spot.id && beforeStreet.note && <p className="rm-fine" role="status">{beforeStreet.note}</p>}
          {tab === 'snapshot' && locked && (
            <div className="rm-locked">
              {ownershipKnown && !ownedAlready && <b>SNAPSHOT SEALED</b>}
              {!ownershipKnown || (ownedAlready && paid.state.kind !== 'error') ? null : home
                ? <p>Blow up your own home. The Street View picture of your address is turned into the ruin it would be: rubble, with your vault door in the ground and your number on it. Made just for you, yours to download and share.</p>
                : personal
                ? (streetState === 'no'
                  ? <p>No Street View picture of this place can be found, so no pre-war footage exists. Unlock it anyway and you get the aftermath alone: a crater or a heap of burnt rubble, nothing recognizable. 300 caps come back.</p>
                  : <p>Unlock it and the Street View picture of this place is turned into what it looks like now: collapsed, burnt and overgrown. Made just for you, yours to download and share.</p>)
                : viaStreet
                ? <p>There is no free photograph of this place, so its snapshot is made from Street View: the street picture of it is turned into what it looks like now, collapsed, burnt and overgrown. Yours to download and share.</p>
                : <p>Unlock it and the photograph of this place is blown apart before your eyes, leaving it as it is now: collapsed, burnt and overgrown. Yours to download and share.</p>}
              {paid.state.kind === 'error' && (paid.state.resetsAt ? <ProjectorDown resetsAt={paid.state.resetsAt} /> : <p className="rm-account-note">{paid.state.message}</p>)}
              {!ownershipKnown ? (
                <button type="button" className="rm-btn rm-developing" disabled><CogSpinner /> CHECKING YOUR FILM…</button>
              ) : paid.state.kind === 'working' || (ownedAlready && paid.state.kind !== 'error') ? (
                <button type="button" className="rm-btn rm-developing" disabled><CogSpinner /> RETRIEVING FILM<LoadBar seconds={20} /></button>
              ) : (
                <button type="button" className="rm-btn" onClick={() => (!account.session ? onAccount() : (account.credits ?? 0) < cost ? setBuying(true) : void paid.run())}>{home ? 'BLOW UP MY HOME' : 'UNLOCK'} FOR <Caps n={account.session ? `${caps(cost)}/${(caps(account.credits ?? 0) + account.loose).toLocaleString('en-US')}` : caps(cost)} /></button>
              )}
            </div>
          )}
          <div className="rm-modal-crt" aria-hidden="true" />
        </div>

        {tab === 'snapshot' && paidReady?.rubble && (
          <p className="rm-modal-credit rm-rubble-note">Sorry, no pre-war footage of this location can be found, only the aftermath.{paidReady.refunded && paid.state.kind === 'ready' && paid.state.fresh ? ` ${paidReady.refunded * 100} caps refunded.` : ''}</p>
        )}
        {tab === 'snapshot' && reveal && personal && !paidReady?.rubble && (
          <p className="rm-modal-credit">Made from Google Street View imagery.</p>
        )}
        {tab === 'snapshot' && reveal?.pristine && <p className="rm-modal-credit">Made for WastelandMaps. Nothing has ever touched this door.</p>}
        {tab === 'snapshot' && reveal && !personal && reveal.credit && (
          <p className="rm-modal-credit">
            Made from “{reveal.credit.photo}” by {reveal.credit.author}, {reveal.credit.license}, via{' '}
            <a href={reveal.credit.page} target="_blank" rel="noreferrer">{sourceLabel(reveal.credit.page)}</a>. Shared under the same license.
          </p>
        )}

        {tab === 'scene' && (
        <div className="rm-modal-text">
          {journal.map((line, i) => <p key={i}>{line}</p>)}
          <dl>
            <div><dt>ENEMIES</dt><dd>{plan ? planEnemies(plan) : spot.kind === 'vault' ? 'None' : spot.threat}</dd></div>
            <div><dt>LOOT</dt><dd>{raid ? lootSummary(raid) : plan ? plan.lootTypes.map(lootName).join(', ') : spot.loot}</dd></div>
          </dl>
        </div>
        )}
      </div>
      {buying && <BuyCaps onClose={() => setBuying(false)} onBought={() => void account.refresh()} />}
      {entering && home && <VaultHome title={spot.name} account={account} onExit={() => setEntering(false)} vacation={vacation} />}
      {(booting || (raiding && !fightUp)) && <div className="rm-raid rm-raid-boot" onClick={(e) => e.stopPropagation()}><div style={{ display: 'grid', justifyItems: 'center', gap: 18 }}><LoadBar label="LOADING" />{(bootSlow || !startRaid) && <button type="button" className="rm-btn" onClick={() => { setBootGaveUp(true); setRaiding(false); }}>BACK</button>}</div></div>}
      {raiding && reveal && raid && tags?.id === spot.id && (
        <RaidScreen metroId={metroId} plan={raid} placeId={spot.id} imageUrl={reveal.after} spawns={spawnsForSpot(spot, tags.spawns)} tagged={!!tags.spawns} account={account} sound={sound} onExit={() => setRaiding(false)} onSignIn={onAccount} guestPreview={!account.session && gated} />
      )}
    </div>
  );
}
