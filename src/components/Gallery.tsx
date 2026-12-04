// The gallery: the finished pictures this person has unlocked (never the original photo, the bomb or the video), flipped through left and right, whether or not they have
// ever been to the place. Collapsed until opened. It tells the Share tab which picture is showing so the link above it, and the copy, print and save buttons, follow it.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { galleryUrl, loadGallery, type Account, type GalleryItem } from '../lib/account';
import { distanceMeters, hashString } from '../lib/wasteland';
import { loadIndex, metroAt } from '../lib/metros';
import BlowApart from './BlowApart';
import { findSnapshot } from '../lib/snapshot';
import { CRYSTAL_RESTING, CRYSTAL_TODAY, streetPhoto } from '../lib/streetCache';
import { streetViewPictureUrl } from '../lib/addressSearch';
import { loadMetro } from '../lib/metros';
import { PERSONAL_CATEGORY, type PersonalKind } from '../lib/personal';
import { type CategoryId } from '../lib/wasteland';
import CategoryChips from './CategoryChips';

export interface GalleryNow { item: GalleryItem; city: string | null; url: string | null }

export default function Gallery({ account, onNow, onOpenPlace }: { account: Account; onNow: (now: GalleryNow | null) => void; /** Brings a place up on the map with its card. */ onOpenPlace?: (it: GalleryItem) => void }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [sort, setSort] = useState<'dist' | 'time'>('time');
  // what kinds of place are shown (the same buttons as the Locations tab), and whether the person's own are
  const [hidden, setHidden] = useState<Set<CategoryId>>(new Set());
  const [cats, setCats] = useState<Record<string, CategoryId>>({});
  const [urls, setUrls] = useState<Record<string, string | 'none'>>({});
  /** The photograph each picture was made from (found again, freely licensed ones only), and who found the place first. */
  const [befores, setBefores] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [finders, setFinders] = useState<Record<string, { by: string | null; at: string } | null>>({});
  const [cities, setCities] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const asked = useRef(new Set<string>());

  // the list is asked for when the gallery is first opened
  useEffect(() => {
    if (!open || items !== null || !account.session) return;
    let cancelled = false;
    void loadGallery().then((r) => { if (cancelled) return; if (r) setItems(r); else setFailed(true); });
    return () => { cancelled = true; };
  }, [open, items, account.session]);

  const homeAt = account.home?.lat !== undefined && account.home?.lng !== undefined ? { lat: account.home.lat, lng: account.home.lng } : null;
  // the kind of each place: a landmark's from the metro's own list, a personal address's from the kind it was sorted into
  useEffect(() => {
    if (!items?.length) return;
    let cancelled = false;
    void (async () => {
      const metros = await loadIndex();
      const out: Record<string, CategoryId> = {};
      const byMetro = new Map<string, GalleryItem[]>();
      for (const it of items) {
        if (it.kind !== 'place') { out[it.id] = PERSONAL_CATEGORY[(it.pkind as PersonalKind) ?? 'house'] ?? 'houses'; continue; }
        const m = it.lat !== null && it.lng !== null ? metroAt(metros, { lat: it.lat, lng: it.lng }, 120) : null;
        if (!m) { out[it.id] = 'other'; continue; }
        byMetro.set(m.id, [...(byMetro.get(m.id) ?? []), it]);
        void m;
      }
      for (const [id, list] of byMetro) {
        const entry = metros.find((x) => x.id === id);
        const places = entry ? await loadMetro(entry).catch(() => []) : [];
        const lookup = new Map(places.map((p) => [p.id, p.category]));
        for (const it of list) out[it.id] = lookup.get(it.id) ?? 'other';
      }
      if (!cancelled) setCats(out);
    })();
    return () => { cancelled = true; };
  }, [items]);
  const isPersonal = (it: GalleryItem) => it.kind !== 'place';
  const catOf = (it: GalleryItem): CategoryId => cats[it.id] ?? (isPersonal(it) ? 'houses' : 'other');
  const counts = useMemo(() => { const m = new Map<CategoryId, number>(); for (const it of items ?? []) { const c = catOf(it); m.set(c, (m.get(c) ?? 0) + 1); } return m; }, [items, cats]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: CategoryId) => setHidden((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const shown = useMemo(() => {
    const rows = (items ?? []).filter((it) => !hidden.has(catOf(it))).map((it) => ({ it, d: homeAt && it.lat !== null && it.lng !== null ? distanceMeters(homeAt, { lat: it.lat, lng: it.lng }) : Number.POSITIVE_INFINITY }));
    rows.sort(sort === 'dist' ? (a, b) => a.d - b.d : (a, b) => (a.it.at < b.it.at ? 1 : a.it.at > b.it.at ? -1 : 0));
    return rows.map((r) => r.it);
  }, [items, sort, hidden, cats, homeAt?.lat, homeAt?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // the city of each one: what the server knew, or the metro it is in
  useEffect(() => {
    if (!shown.length) return;
    let cancelled = false;
    void loadIndex().then((metros) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const it of shown) {
        if (it.city) next[it.id] = it.city;
        else if (it.lat !== null && it.lng !== null) { const m = metroAt(metros, { lat: it.lat, lng: it.lng }, 120); if (m) next[it.id] = m.name; }
      }
      setCities(next);
    });
    return () => { cancelled = true; };
  }, [shown]);

  // the picture on show and the ones either side of it are fetched (a link for each, good for an hour)
  const want = useCallback((it: GalleryItem | undefined) => {
    if (!it || asked.current.has(it.id)) return;
    asked.current.add(it.id);
    void galleryUrl(it.id).then((u) => { setFinders((prev) => ({ ...prev, [it.id]: u?.discovered ?? null })); setUrls((prev) => ({ ...prev, [it.id]: u?.url ?? 'none' })); });
    // an address's replay uses the street photograph kept on this device (asked for again only within the gates)
    if (it.kind !== 'place' && it.lat !== null && it.lng !== null) { const at = { lat: it.lat, lng: it.lng }; void streetPhoto(it.id, true, () => streetViewPictureUrl(at)).then((r) => { if (r.kind === 'photo') setBefores((prev) => ({ ...prev, [it.id]: r.url })); else if (r.kind === 'cooling' || r.kind === 'limit') setNotes((prev) => ({ ...prev, [it.id]: r.kind === 'cooling' ? CRYSTAL_RESTING : CRYSTAL_TODAY })); }); }
    if (it.kind === 'place' && it.lat !== null && it.lng !== null && it.id.startsWith('wd:')) void findSnapshot({ lat: it.lat, lng: it.lng }, it.name, it.id.slice(3)).then((sn) => { if (sn) setBefores((prev) => ({ ...prev, [it.id]: sn.imageUrl })); });
  }, []);
  useEffect(() => { if (open) for (const k of [index, index + 1, index - 1]) want(shown[k]); }, [open, index, shown, want]);

  const current = open ? shown[index] : undefined;
  const currentUrl = current ? (urls[current.id] && urls[current.id] !== 'none' ? urls[current.id] : null) : null;
  useEffect(() => { onNow(current ? { item: current, city: cities[current.id] ?? current.city, url: currentUrl } : null); }, [current, currentUrl, cities]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onNow(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  // the order changed: back to the first picture
  useEffect(() => { setIndex(0); track.current?.scrollTo({ left: 0 }); }, [sort, hidden]);
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(Math.max(0, Math.min(shown.length - 1, i)));
  };

  const note = '';
  /** The buttons of the picture on show stand still above the row of pictures (they used to ride along with each one). */
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null);

  return (
    <section className="rm-gallery" aria-label="Gallery">
      <button type="button" className="rm-gallery-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <h3>GALLERY</h3><span aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="rm-gallery-body">
          {!account.session && <p className="rm-empty">Sign in to see the pictures you have unlocked.</p>}
          {account.session && items === null && !failed && <p className="rm-empty">Loading your pictures…</p>}
          {failed && <p className="rm-empty">The gallery could not be reached. Try again in a moment.</p>}
          {items !== null && items.length === 0 && <p className="rm-empty">Nothing unlocked yet. Open a place&apos;s snapshot and unlock it, and its picture will be kept here.</p>}
          {items !== null && items.length > 0 && <CategoryChips counts={counts} hidden={hidden} onToggle={toggle} />}
          {items !== null && items.length > 0 && shown.length === 0 && <p className="rm-empty">Nothing here with those kinds switched off.</p>}
          {shown.length > 1 && (
            <div className="rm-sort-toggle" role="group" aria-label="Order of the pictures">
              <button type="button" className={sort === 'dist' ? 'on' : ''} aria-pressed={sort === 'dist'} onClick={() => setSort('dist')}>DIST</button>
              <button type="button" className={sort === 'time' ? 'on' : ''} aria-pressed={sort === 'time'} onClick={() => setSort('time')}>TIME</button>
            </div>
          )}
          {shown.length > 0 && (
            <>
              <div className="rm-gallery-actions" ref={setActionsHost} />
              <div className="rm-gallery-track" ref={track} onScroll={onScroll}>
                {shown.map((it) => {
                  const url = urls[it.id];
                  return (
                    <figure className="rm-gallery-slide" key={it.id}>
                      {url && url !== 'none'
                        ? <BlowApart actionsHost={actionsHost} active={it.id === shown[index]?.id} instant sound={false} key={url} beforeUrl={befores[it.id] ?? ''} afterUrl={url} name={it.name} file={`${it.name.replace(/[^A-Za-z0-9]+/g, '-')}-wastelandmaps.png`} seed={hashString(it.id)} seenId={it.id} discovered={finders[it.id] ?? null} />
                        : <div className="rm-gallery-frame"><div className="rm-gallery-wait">{url === 'none' ? 'THIS PICTURE IS NOT AVAILABLE RIGHT NOW' : 'LOADING…'}</div></div>}
                      <figcaption>{notes[it.id] && !befores[it.id] ? <small className="rm-gallery-note">{notes[it.id]}</small> : null}<button type="button" className="rm-gallery-name" onClick={() => onOpenPlace?.(it)}><b>{it.name}</b>{cities[it.id] ? <i>{cities[it.id]}</i> : null}</button></figcaption>
                    </figure>
                  );
                })}
              </div>
              <p className="rm-gallery-count" aria-live="polite">{Math.min(index + 1, shown.length)} OF {shown.length}{note ? ` · ${note}` : ''}</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
