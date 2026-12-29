import { useEffect, useRef, useState } from 'react';
import { touchScreen } from '../lib/bigMap';
import { createHtmlMarker, type HtmlMarkerHandle } from '../lib/htmlMarker';
import { iconFor } from '../lib/icons';
import { placeIcon } from '../lib/placeIcons';
import { landmarkIcon } from '../lib/landmarkIcons';
import { freeRenderFor } from '../lib/renders';
import { pointsFor } from '../lib/points';
import { stylesAt, type Look } from '../lib/looks';
import type { Region } from '../lib/google';
import type { TravelRun } from '../lib/travel';
import { decodeRoad, loadFlood, loadFloodRoads, patchDepth, patchOutline, type FloodPatch } from '../lib/flood';
import { waitingLine } from '../lib/waitingLoot';
import { VAULT_ZERO_ID } from '../lib/vaultZero';
import { cloudOutline } from '../lib/zones';
import { levelsAt, type RegionLabel } from '../lib/regions';
import { VAULT_ID, distanceMeters, hashString, subtitle, type CategoryId, type LatLng, type Location, type Wasteland } from '../lib/wasteland';

/**
 * Is the point inside the visible bounds, grown by a fraction of their size? The bounds can cross the antimeridian (west is east of east), which is
 * what the map reports over the Pacific: a plain west <= lng <= east test then fails for every place at once and the names and pins all vanish.
 */
function boundsContain(b: google.maps.LatLngBoundsLiteral, lat: number, lng: number, grow: number): boolean {
  const padLat = (b.north - b.south) * grow;
  if (lat > b.north + padLat || lat < b.south - padLat) return false;
  const span = b.east >= b.west ? b.east - b.west : b.east - b.west + 360;
  if (span * (1 + 2 * grow) >= 360) return true;
  const rel = (((lng - (b.west - span * grow)) % 360) + 360) % 360;
  return rel <= span * (1 + 2 * grow);
}
/** The longitude in the middle of the visible bounds, also across the antimeridian. */
function boundsCenterLng(b: google.maps.LatLngBoundsLiteral): number {
  const span = b.east >= b.west ? b.east - b.west : b.east - b.west + 360;
  const mid = b.west + span / 2;
  return mid > 180 ? mid - 360 : mid;
}

const hexRgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbHex = (c: number[]): string => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

/**
 * The colour of a flooded patch's layers. The water is one colour, the sea's own (measured off the live map: the ocean and the middle of a patch are the same pixel
 * colour). The layers are stacked, and only the outermost has the land showing through it, so that one is tinted to cancel the land: laid at its opacity over the
 * land it comes out exactly the colour of the sea, so no edge of the land can be seen under the water. Every layer inside it is the sea's own colour (on top of sea,
 * more sea), so only the streets fade, never the water. The outer layer is nearly solid, so where a patch reaches over the real ocean the tint changes it by almost nothing.
 */
function floodLayerColor(look: Look, layer: number, alpha: number): string {
  if (layer > 0) return look.floodFill;
  const sea = hexRgb(look.floodFill);
  const land = hexRgb(look.floodLand);
  return rgbHex(sea.map((o, i) => (o - (1 - alpha) * land[i]) / alpha));
}

/**
 * Opacity of each nested layer of a flooded patch, outermost first. How much of what is under the water still shows after layer k (1 minus its total opacity) shrinks
 * by the same factor every layer, from the edge's (a streets show faintly, the land is cancelled by the tint) to almost nothing at the middle, so every layer after
 * the first covers a good part of what is left (never a thin film: the map is drawn in 8 bits, and a layer that changes a colour by less than half a step does nothing,
 * which used to leave the middle of the water a step or two off the sea's colour, more so the more layers there were).
 */
function floodLayerAlphas(strength: number, layers: number, edge = 0.93): number[] {
  if (layers <= 1) return [strength];
  const deepest = Math.min(0.997, strength + 0.12);
  const first = 1 - edge, last = 1 - deepest;
  const left = (k: number) => first * Math.pow(last / first, k / (layers - 1));
  return Array.from({ length: layers }, (_, k) => (k === 0 ? 1 - left(0) : 1 - left(k) / left(k - 1)));
}

interface Props {
  look: Look;
  region: Region | null;
  wasteland: Wasteland | null;
  locations: Location[];
  hiddenCategories: Set<CategoryId>;
  /** The ME button on the map, above the zoom buttons: go to where the device is. */
  onLocate: () => void;
  locateDisabled: boolean;
  selectedId: string | null;
  visited: Set<string>;
  /** Places already looted: their label says [Cleared]. */
  cleared: Set<string>;
  /** The loot waiting at looted places that have not been discovered yet (shown on their tag next to [Cleared]). */
  waiting?: Map<string, Partial<Record<string, number>>>;
  /** Where you are standing. */
  player: LatLng | null;
  /** A trip to animate, or null. */
  travel: TravelRun | null;
  onArrive: () => void;
  /** Driving navigation: the route to draw, and the map follows you along it. Null when not navigating. */
  nav: { path: LatLng[]; steps: { text: string; meters: number; start: LatLng; end: LatLng; path: LatLng[] }[]; step: number; /** Walking directions: the map zooms in further. */ walking?: boolean } | null;
  onSelect: (id: string | null) => void;
  /** The map came to rest somewhere: where, and how far in. */
  onViewport: (center: LatLng, zoom: number) => void;
  /** A tap and hold on the map, close in enough that the buildings' outlines show: the point under the finger. */
  onLongPress?: (position: LatLng) => void;
  /** Names of continents, countries and states, shown when the map is zoomed out. */
  regionLabels: RegionLabel[];
  /** Flooded patches near the coast. */
  flood: FloodPatch[];
  /** Where to put the map when the page opens: a country frame, or exactly where someone left off. Applied each time it changes. */
  startView: { kind: 'bounds'; bounds: google.maps.LatLngBoundsLiteral } | { kind: 'view'; center: LatLng; zoom: number } | null;
}

/** The most markers on the map at once. */
const MAX_PINS = 450;
const WORLD_VIEW = { center: { lat: 39.5, lng: -98.35 }, zoom: 4 };
/** From this zoom in (nearly street level: where the side streets and the buildings' outlines show) every name tag stays on its own. Before that only the brief tags show (a place picked up on the radio, or one that appears as the map is zoomed in, its name unscrambling for a moment), and they do not come back as the map is zoomed in. */
const LABEL_ZOOM = 17;
/** Picking a place from the list zooms the map in to at least this far. */
const PICK_ZOOM = 16;
/** The picked place's name tag stays while you zoom out as far as this (about where the ordinary places drop off the map, leaving the famous landmarks), and goes below it. */
const SELECTED_TAG_ZOOM = 11;
/** Below this zoom (zoomed out past a city) the irradiated zones are taken off the map: they only belong to the city you are looking at. */
const CITY_ZOOM = 9;
/** The radiation icons and their IRRADIATED tags show from this zoom in (the same level the personal icons drop off at); their IRRADIATED tags show only at the zoom where every other name tag does; the clouds stay longer. */
const TAG_ZOOM = 12;

/**
 * How far in the map has to be (Google zoom level) before a place gets a marker, so a big metro does not clutter the screen or slow the map:
 * the permanent-snapshot landmarks, your home and the place you picked are always there; the famous second-tier landmarks show from state level
 * (zoom 6); then, as you come in, the places that are worth more first (city level), and the smallest ones, your own places and the atlas only at
 * neighborhood level (the vault entrances too: they are the first to go on the way out, below zoom 11). Zooming back out takes them away again.
 */
/** What a pin looks like, so a pin made too early (the home, before the account's home had loaded: a plain house instead of the vault cog) is made again when its place changes. */
const pinSig = (l: Location): string => `${l.icon}|${l.name}|${l.personal?.home ? 'home' : ''}|${l.vault ? 'vault' : ''}|${l.famous ? 'famous' : ''}`;

export function minZoomFor(loc: Location, selectedId: string | null): number {
  // vault entrances are everywhere in a big city (a couple of dozen on screen at zoom 9 and 10), so they drop off the map early on the way out: zoom 10 and
  // below, long before the places around them (those go at 8 to 11), unless one is the place picked or your home. (Vault 0 is not one of these: see below.)
  if (loc.vault && !loc.personal?.home && loc.id !== selectedId) return 11;
  if (loc.id === VAULT_ZERO_ID) return 3; // always there at the bottom of the world, from the first zoom steps
  // (a vacation vault is shown just as the home vault is: from the first zoom steps, in the same large size)
  if (loc.personal?.home || String(loc.icon).startsWith('vacation:') || freeRenderFor(loc.id) || loc.id === selectedId || (loc.personal && !loc.personal.saved)) return 0;
  if (loc.personal) return 12; // the small personal address icons: nine zoom levels back from the closest
  if (loc.famous) return 6;
  const pts = pointsFor(loc);
  return pts >= 30 ? 8 : pts >= 20 ? 9 : pts >= 15 ? 10 : 11;
}

/**
 * Makes a marker respond to a press: a click (mouse, keyboard) and also a tap (touch or pen), which is read from the finger going down and up in
 * about the same place, because a phone does not always turn a tap on a map marker into a click.
 */
let lastPressAt = 0;
function onPress(el: HTMLElement, action: () => void) {
  let down: { x: number; y: number; at: number } | null = null;
  let tappedAt = 0;
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, at: Date.now() }; });
  el.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' || !down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (moved < 14 && Date.now() - down.at < 700) {
      tappedAt = Date.now();
      lastPressAt = tappedAt;
      e.stopPropagation();
      action();
    }
    down = null;
  });
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (Date.now() - tappedAt < 800) return; // the tap above already did it
    lastPressAt = Date.now();
    action();
  });
}

function pinElement(kind: string, iconHtml: string, label: string, sub: string, className: string): HTMLElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `rm-pin ${className}`;
  el.dataset.kind = kind;
  el.innerHTML = `<span class="rm-pin-icon">${iconHtml}</span><span class="rm-pin-label"><b></b><i></i></span>`;
  (el.querySelector('b') as HTMLElement).textContent = label;
  (el.querySelector('i') as HTMLElement).textContent = sub;
  return el;
}

/** A looted place shows [Cleared] under its name (the line it normally has is kept to put back). */
function markCleared(el: HTMLElement, cleared: boolean, waiting = '') {
  const line = el.querySelector('.rm-pin-label i') as HTMLElement | null;
  if (!line) return;
  if (el.dataset.sub === undefined) el.dataset.sub = line.textContent ?? '';
  el.classList.toggle('rm-pin-cleared', cleared);
  line.textContent = cleared ? (waiting ? `[Cleared] ${waiting}` : '[Cleared]') : el.dataset.sub;
}

function playerElement(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'rm-player';
  el.innerHTML = '<span class="rm-player-ring"></span><span class="rm-player-arrow"></span><span class="rm-player-tag">YOU</span>';
  return el;
}

/** A place's label first shows the real name, then scrambles letter by letter into its wasteland name. */
function morphLabel(el: HTMLElement, from: string, to: string) {
  const title = el.querySelector('b') as HTMLElement | null;
  if (!title) return;
  const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&';
  const length = Math.max(from.length, to.length);
  const started = performance.now();
  const duration = 1100;
  title.textContent = from;
  const timer = window.setInterval(() => {
    const t = Math.min(1, (performance.now() - started) / duration);
    const settled = Math.floor(t * length);
    let out = '';
    for (let i = 0; i < length; i++) {
      if (i < settled) out += to[i] ?? '';
      else out += to[i] === ' ' ? ' ' : glyphs[Math.floor(Math.random() * glyphs.length)];
    }
    title.textContent = t >= 1 ? to : out;
    if (t >= 1) window.clearInterval(timer);
  }, 45);
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** The Google map, drawn in the chosen look, with the wasteland on top: locations, the vault, the radiation zones, and you. */
/** From this zoom in the map draws the buildings' outlines, and a tap and hold on one asks for its address. */
const LONG_PRESS_ZOOM = 17;

export default function MapView({ onLongPress, onLocate, locateDisabled, look, region, wasteland, locations, hiddenCategories, selectedId, visited, cleared, waiting, player, travel, onArrive, nav, onSelect, onViewport, regionLabels, startView }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const locateRef = useRef(onLocate);
  const navLive = useRef(false);
  const recenterRef = useRef<() => void>(() => undefined);
  const meButton = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    locateRef.current = onLocate;
    if (meButton.current) meButton.current.disabled = locateDisabled;
  }, [onLocate, locateDisabled]);
  const [view, setView] = useState<google.maps.LatLngBoundsLiteral | null>(null);
  const everShown = useRef(new Set<string>());
  const [zoomNow, setZoomNow] = useState(4);
  const regionMarkers = useRef(new Map<string, HtmlMarkerHandle>());
  const lastPanned = useRef<string | null>(null);
  const floodShapes = useRef(new Map<string, google.maps.Polygon>());
  /** The main roads running into the flooded patches: drawn fading and thinning toward the middle of the water. */
  const roadShapes = useRef(new Map<string, google.maps.Polyline[]>());
  const mapRef = useRef<google.maps.Map | null>(null);
  const pins = useRef(new Map<string, { handle: HtmlMarkerHandle; el: HTMLElement; position: google.maps.LatLngLiteral; sig: string }>());
  const extras = useRef<{ handle?: HtmlMarkerHandle; circle?: google.maps.Circle; clouds?: google.maps.Polygon[] }[]>([]);
  const vault = useRef<{ el: HTMLElement; position: LatLng } | null>(null);
  const farRoads = useRef(true);
  const lookRef = useRef(look);
  const you = useRef<{ handle: HtmlMarkerHandle; el: HTMLElement } | null>(null);
  const onSelectRef = useRef(onSelect);
  const onArriveRef = useRef(onArrive);
  const onViewportRef = useRef(onViewport);
  const onLongPressRef = useRef(onLongPress);
  const visitedRef = useRef(visited);
  const clearedRef = useRef(cleared);
  const waitingRef = useRef(waiting);
  const lastDrag = useRef(0);
  useEffect(() => {
    onSelectRef.current = onSelect;
    onArriveRef.current = onArrive;
    onViewportRef.current = onViewport;
    onLongPressRef.current = onLongPress;
    visitedRef.current = visited;
    clearedRef.current = cleared;
    waitingRef.current = waiting;
  }, [onSelect, onArrive, onViewport, onLongPress, visited, cleared, waiting]);

  // the map itself, once
  useEffect(() => {
    if (!holder.current) return;
    const map = new google.maps.Map(holder.current, {
      center: WORLD_VIEW.center,
      zoom: WORLD_VIEW.zoom,
      disableDefaultUI: true,
      zoomControl: false,   // (our own buttons below: Google's drop away at some zooms)
      gestureHandling: 'greedy',
      clickableIcons: false,
      disableDoubleClickZoom: touchScreen(),   // (two taps on open map make the big map: lib/bigMap.ts)
      styles: stylesAt(look, WORLD_VIEW.zoom),
      backgroundColor: look.background,
      minZoom: 3,
    });
    mapRef.current = map;
    // ME: a small square the width of the zoom buttons, above them (the crosshair with ME under it)
    const me = document.createElement('button');
    me.type = 'button';
    me.className = 'rm-me';
    me.title = 'Use my current position';
    me.innerHTML = '<span>⌖</span><small>ME</small>';
    // on the road the same button (in the same place) brings the map back in on the rider; otherwise it finds where you are
    me.addEventListener('click', () => { if (navLive.current) recenterRef.current(); else locateRef.current(); });
    meButton.current = me;
    // the zoom buttons are ours (Google's own vanished for a moment one step from the closest view): + and - in the green of the ME button, always there
    const zoomBox = document.createElement('div');
    zoomBox.className = 'rm-zoombox';
    const zbtn = (label: string, title: string, by: number) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rm-zoombtn'; b.textContent = label; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', () => { const z = map.getZoom() ?? 4; map.setZoom(Math.max(2, Math.min(21, z + by))); }); return b; };
    zoomBox.append(zbtn('+', 'Zoom in', 1), zbtn('−', 'Zoom out', -1));
    map.controls[google.maps.ControlPosition.RIGHT_BOTTOM].push(zoomBox);
    map.controls[google.maps.ControlPosition.RIGHT_BOTTOM].push(me);
    if (import.meta.env.DEV) (window as unknown as { __wlmap?: google.maps.Map }).__wlmap = map; // for the browser checks in _tools
    if (import.meta.env.DEV) (window as unknown as { __wlflood?: Map<string, google.maps.Polygon> }).__wlflood = floodShapes.current;
    if (import.meta.env.DEV) (window as unknown as { __wlroads?: Map<string, google.maps.Polyline[]> }).__wlroads = roadShapes.current;
    const markClose = () => {
      const zoom = map.getZoom() ?? 0;
      const far = zoom < 11;
      if (far !== farRoads.current) { farRoads.current = far; map.setOptions({ styles: stylesAt(lookRef.current, zoom) }); }
      holder.current?.classList.toggle('rm-zoomed', zoom >= LABEL_ZOOM);
      holder.current?.classList.toggle('rm-near', zoom >= SELECTED_TAG_ZOOM);
      // half size at city level, full size from three zoom steps closer
      holder.current?.style.setProperty('--pin-size', `${Math.round(Math.min(36, Math.max(18, 18 + (zoom - 11) * 6)))}px`);
    };
    map.addListener('zoom_changed', markClose);
    // tap and hold on the map (from the zoom where the buildings' outlines show): the address of what is under the finger
    const host = holder.current;
    if (host) {
      let press: { x: number; y: number; id: number; timer: number } | null = null;
      const touches = new Set<number>();
      const cancel = () => { if (press) window.clearTimeout(press.timer); press = null; };
      const pointAt = (clientX: number, clientY: number): google.maps.LatLng | null => {
        const bounds = map.getBounds(), proj = map.getProjection();
        if (!bounds || !proj) return null;
        const rect = host.getBoundingClientRect();
        const ne = proj.fromLatLngToPoint(bounds.getNorthEast()), sw = proj.fromLatLngToPoint(bounds.getSouthWest());
        if (!ne || !sw) return null;
        const scale = 2 ** (map.getZoom() ?? 0);
        return proj.fromPointToLatLng(new google.maps.Point((clientX - rect.left) / scale + sw.x, (clientY - rect.top) / scale + ne.y));
      };
      host.addEventListener('pointerdown', (e) => {
        if (e.isPrimary) touches.clear(); // a finger that came up without the map hearing of it (after a pinch, say) must not block every press that follows
        touches.add(e.pointerId);
        cancel();
        if (touches.size > 1 || (e.pointerType === 'mouse' && e.button !== 0)) return;
        if ((e.target as HTMLElement).closest('.rm-pin, button, a, .gmnoprint, .gm-control-active, .rm-poster-title')) return;
        if ((map.getZoom() ?? 0) < LONG_PRESS_ZOOM || !onLongPressRef.current) return;
        const x = e.clientX, y = e.clientY;
        press = { x, y, id: e.pointerId, timer: window.setTimeout(() => {
          press = null;
          const at = pointAt(x, y);
          if (!at) return;
          lastPressAt = Date.now(); // the lift of the finger is not a tap on empty map
          onLongPressRef.current?.({ lat: at.lat(), lng: at.lng() });
        }, 550) };
      });
      host.addEventListener('pointermove', (e) => { if (press && (e.pointerId !== press.id || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10)) cancel(); });
      const lifted = (e: PointerEvent) => { touches.delete(e.pointerId); cancel(); };
      window.addEventListener('pointerup', lifted, true); window.addEventListener('pointercancel', lifted, true);
      host.addEventListener('pointerup', lifted);
      host.addEventListener('pointercancel', lifted);
      host.addEventListener('contextmenu', (e) => { if ((map.getZoom() ?? 0) >= LONG_PRESS_ZOOM && onLongPressRef.current) e.preventDefault(); }); // no callout over the address bubble
    }
    // moving the map by hand pauses the navigation's following for a few seconds
    map.addListener('dragstart', () => { lastDrag.current = Date.now(); });
    map.addListener('zoom_changed', () => { if (Date.now() - autoZoomAt.current > 1500) userZoomed.current = true; });
    // a click on empty map clears the choice, but not the same moment a marker was pressed
    map.addListener('click', () => {
      if (Date.now() - lastPressAt > 600) onSelectRef.current(null);
    });
    map.addListener('idle', () => {
      setView(map.getBounds()?.toJSON() ?? null);
      setZoomNow(map.getZoom() ?? 4);
      const c = map.getCenter();
      if (c) onViewportRef.current({ lat: c.lat(), lng: c.lng() }, map.getZoom() ?? 0);
    });
    markClose();
    // whenever the holder changes size (turning the phone, the side-by-side layout coming and going) the map is told, a few times as the layout settles
    let settle: number[] = [];
    const refit = () => {
      settle.forEach((t) => window.clearTimeout(t));
      settle = [0, 120, 400, 900].map((ms) => window.setTimeout(() => { if (mapRef.current === map) google.maps.event.trigger(map, 'resize'); }, ms));
    };
    const watcher = new ResizeObserver(refit);
    watcher.observe(holder.current);
    const currentPins = pins.current;
    return () => {
      watcher.disconnect();
      settle.forEach((t) => window.clearTimeout(t));
      currentPins.forEach((p) => p.handle.setMap(null));
      currentPins.clear();
      you.current?.handle.setMap(null);
      you.current = null;
      mapRef.current = null;
    };
    // the look is applied by the next effect; creating the map must not depend on it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // switching look restyles the map and recolors the overlays
  useEffect(() => {
    lookRef.current = look;
    mapRef.current?.setOptions({ styles: stylesAt(look, mapRef.current.getZoom() ?? 12), backgroundColor: look.background });
  }, [look]);

  // a new city: fly there
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !region || region.keepView) return;
    map.fitBounds(region.bounds, 24);
  }, [region]);

  // the page opens at a country, or where the person left off
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !startView) return;
    if (startView.kind === 'bounds') map.fitBounds(startView.bounds, 0);
    else {
      map.setCenter(startView.center);
      map.setZoom(startView.zoom);
    }
  }, [startView]);

  // the vault and the radiation zones
  useEffect(() => {
    const map = mapRef.current;
    extras.current.forEach((x) => {
      x.handle?.setMap(null);
      x.circle?.setMap(null);
      x.clouds?.forEach((c) => c.setMap(null));
    });
    extras.current = [];
    vault.current = null;
    if (!map || !wasteland) return;


    for (const zone of wasteland.zones) {
      // a soft, uneven cloud: three layers, each a different shape, thickest at the middle
      const seed = zone.seed ?? hashString(`${zone.position.lat.toFixed(4)},${zone.position.lng.toFixed(4)}`);
      // each cloud is its own size: 30 to 60 percent bigger than it was drawn before
      const grow = 1.3 + (Math.abs(hashString(`grow:${seed}`)) % 1000) / 1000 * 0.3;
      const clouds = [[1, 0.1], [0.72, 0.12], [0.46, 0.16]].map(([scale, opacity], layer) => new google.maps.Polygon({
        map, clickable: false, zIndex: 3 + layer, paths: cloudOutline(zone.position, zone.radiusMeters * 1.3 * grow * scale, seed, layer),
        fillColor: look.zoneStroke, fillOpacity: opacity, strokeColor: look.zoneStroke, strokeOpacity: layer === 0 ? 0.28 : 0, strokeWeight: 1,
      }));
      const marker = createHtmlMarker({
        position: zone.position,
        element: pinElement('rad', iconFor('rad'), zone.name ? zone.name.toUpperCase() : 'IRRADIATED', '[IRRADIATED]', 'rm-pin-rad'),
        zIndex: 10,
      });
      marker.setMap(map);
      extras.current.push({ handle: marker, clouds });
    }
  }, [wasteland, look]);

  // the locations
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    // pins are added and removed one by one, so places that turn up while you travel pop in without the rest flickering
    // only what is on (or near) the screen gets a marker, at most MAX_PINS of them, so even a huge metro stays smooth
    const centerLat = view ? (view.north + view.south) / 2 : 0;
    const centerLng = view ? boundsCenterLng(view) : 0;
    const zoom = zoomNow;
    let inView = locations.filter((l) => !hiddenCategories.has(l.category) && zoom >= minZoomFor(l, selectedId) && (!view || boundsContain(view, l.position.lat, l.position.lng, 0.3)));
    if (inView.length > MAX_PINS) {
      const dist = (l: Location) => Math.hypot(l.position.lat - centerLat, l.position.lng - centerLng);
      // the always-there ones first, then the nearest to the middle of the screen
      inView = inView.sort((a, b) => (minZoomFor(a, selectedId) === 0 ? 0 : 1) - (minZoomFor(b, selectedId) === 0 ? 0 : 1) || dist(a) - dist(b)).slice(0, MAX_PINS);
    }
    const byId = new Map(inView.map((l) => [l.id, l] as const));
    pins.current.forEach((p, id) => {
      const now = byId.get(id);
      if (now && p.sig === pinSig(now)) return; // still wanted, and looks the same
      p.handle.setMap(null);
      pins.current.delete(id); // (a changed one is made again below)
    });
    const firstBatch = pins.current.size === 0;
    let morphed = 0;
    for (const loc of inView) {
      if (pins.current.has(loc.id)) continue;
      const free = freeRenderFor(loc.id); // the always-free landmarks: drawn as themselves, and a little larger
      const el = pinElement(loc.category, (free && landmarkIcon(loc.id.slice(3))) || placeIcon(loc.icon), loc.name, subtitle(loc), [loc.vault ? 'rm-pin-vaultentrance' : '', free || String(loc.icon).startsWith('vacation:') ? 'rm-pin-landmark' : loc.famous ? 'rm-pin-famous' : '', loc.personal?.home || String(loc.icon).startsWith('vacation:') ? 'rm-pin-landmark' : loc.personal ? 'rm-pin-personal' : '', loc.personal && !loc.personal.saved ? 'rm-pin-target' : ''].filter(Boolean).join(' '));
      el.classList.toggle('rm-pin-visited', visitedRef.current.has(loc.id));
      markCleared(el, clearedRef.current.has(loc.id), waitingLine(waitingRef.current?.get(loc.id)).toLowerCase());
      const brandNew = !everShown.current.has(loc.id);
      everShown.current.add(loc.id);
      if (!firstBatch && brandNew) {
        el.classList.add('rm-pin-new');
        if (loc.name !== loc.oldName && morphed++ < 25) {
          // the label shows for a moment while the real name turns into the wasteland one
          el.classList.add('rm-pin-announce');
          morphLabel(el.querySelector('.rm-pin-label') as HTMLElement, loc.oldName, loc.name);
          window.setTimeout(() => el.classList.remove('rm-pin-announce'), 3600);
        }
      }
      onPress(el, () => onSelectRef.current(loc.id));
      const handle = createHtmlMarker({ position: loc.position, element: el, zIndex: 20 });
      handle.setMap(map);
      pins.current.set(loc.id, { handle, el, position: loc.position, sig: pinSig(loc) });
      el.classList.toggle('rm-pin-selected', loc.id === selectedId);
    }
  }, [locations, hiddenCategories, view, zoomNow, selectedId]);

  // standing water on the coast, wherever you are looking and at every zoom: only the patches on screen are drawn (the nearest few hundred), and when
  // zoomed far out each is drawn larger, so the flooded coasts can still be seen from a continent away
  const [allFlood, setAllFlood] = useState<FloodPatch[]>([]);
  useEffect(() => {
    let cancelled = false;
    void loadFlood().then((byMetro) => { if (!cancelled) setAllFlood(Object.values(byMetro).flat()); });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const shapes = floodShapes.current;
    // while navigating they are gone: nobody driving should be confused by them
    if (nav) { shapes.forEach((shape) => shape.setMap(null)); shapes.clear(); return; }
    const cLat = view ? (view.north + view.south) / 2 : 0;
    const cLng = view ? boundsCenterLng(view) : 0;
    const visible = allFlood.filter((p) => !view || boundsContain(view, p[0], p[1], 0.2));
    const near = visible.length > 500 ? visible.sort((x, y) => Math.hypot(x[0] - cLat, x[1] - cLng) - Math.hypot(y[0] - cLat, y[1] - cLng)).slice(0, 500) : visible;
    // Drawn at their true size: as the map zooms out the patches shrink with the land around them (and vanish once they are specks), so the coast never
    // looks drowned. Zoomed in, each patch is a stack of nested outlines, so the water is thin at the shore and deepest in the middle, and the main
    // streets running into it fade out gradually instead of stopping at an edge.
    const onScreen = near.filter((p) => (p[2] * Math.max(1, p[3])) / ((156543.03 * Math.cos((p[0] * Math.PI) / 180)) / 2 ** zoomNow) >= 1.2);
    // a few rings, not dozens: each has to be thick enough to matter (see floodLayerAlphas)
    const baseLayers = zoomNow >= 12 ? 8 : zoomNow >= 10 ? 5 : 1;
    const layers = Math.max(1, Math.min(baseLayers, Math.floor(600 / Math.max(1, onScreen.length))));
    const wanted = new Map<string, { patch: FloodPatch; layer: number }>();
    for (const p of onScreen) {
      for (let k = 0; k < layers; k++) wanted.set(`${p[5]}:${layers}:${k}`, { patch: [p[0], p[1], p[2] * (layers === 1 ? 1 : 1 - (k / (layers - 1)) * 0.45), p[3], p[4], p[5]], layer: k });
    }
    shapes.forEach((shape, key) => {
      if (wanted.has(key)) return;
      shape.setMap(null);
      shapes.delete(key);
    });
    const alphas = floodLayerAlphas(look.floodOpacity, layers, look.floodEdge);
    wanted.forEach(({ patch, layer }, key) => {
      if (shapes.has(key)) return;
      shapes.set(key, new google.maps.Polygon({
        map, paths: patchOutline(patch), clickable: false, zIndex: 2,
        fillColor: floodLayerColor(look, layer, alphas[layer]), fillOpacity: alphas[layer], strokeColor: look.floodFill, strokeOpacity: 0, strokeWeight: 0, // one color, no outline: it reads as the coast itself having moved
      }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allFlood, view, zoomNow, !!nav]); // eslint-disable-line react-hooks/exhaustive-deps
  // the main roads through the water: full strength where they meet the edge, thinner and fainter all the way in, hardly there in the middle
  const [floodRoads, setFloodRoads] = useState<Record<string, number[][]>>({});
  useEffect(() => {
    let cancelled = false;
    void loadFloodRoads().then((r) => { if (!cancelled) setFloodRoads(r); });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const drawn = roadShapes.current;
    const clearAll = () => { drawn.forEach((lines) => lines.forEach((l) => l.setMap(null))); drawn.clear(); };
    if (nav || zoomNow < 11 || Object.keys(floodRoads).length === 0) { clearAll(); return; }
    const colorOf = (type: string): string | undefined => {
      const s = look.mapStyles.find((x) => x.featureType === type && x.elementType === 'geometry.fill');
      return (s?.stylers as { color?: string }[] | undefined)?.find((x) => x.color)?.color;
    };
    const arterial = colorOf('road.arterial') ?? colorOf('road') ?? look.ink;
    const colors = [colorOf('road.highway') ?? look.ink, arterial, arterial];
    const visible = allFlood.filter((p) => floodRoads[String(p[5])] && (!view || boundsContain(view, p[0], p[1], 0.2)));
    const onScreen = visible.filter((p) => (p[2] * Math.max(1, p[3])) / ((156543.03 * Math.cos((p[0] * Math.PI) / 180)) / 2 ** zoomNow) >= 1.2).slice(0, 120);
    const stamp = `${Math.round(zoomNow)}:${look.id}`;
    const wanted = new Set(onScreen.map((p) => `${p[5]}:${stamp}`));
    drawn.forEach((lines, key) => { if (wanted.has(key)) return; lines.forEach((l) => l.setMap(null)); drawn.delete(key); });
    const BANDS = 14;
    const full = [Math.max(2.4, Math.min(9, 1.7 * 2 ** ((zoomNow - 12) / 1.6))), Math.max(1.9, Math.min(7, 1.3 * 2 ** ((zoomNow - 12) / 1.6))), Math.max(1.7, Math.min(6, 1.15 * 2 ** ((zoomNow - 12) / 1.6)))];
    for (const patch of onScreen) {
      const key = `${patch[5]}:${stamp}`;
      if (drawn.has(key)) continue;
      const depth = patchDepth(patch);
      const lines: google.maps.Polyline[] = [];
      for (const raw of floodRoads[String(patch[5])]) {
        const { cls, points } = decodeRoad(raw);
        if (cls >= 1 && zoomNow < 11) continue; // the map itself shows these roads only from city level in
        // cut into short steps so the depth is followed smoothly along the road
        const dense: LatLng[] = [];
        for (let i = 0; i < points.length; i++) {
          dense.push(points[i]);
          const next = points[i + 1];
          if (!next) break;
          const steps = Math.max(1, Math.ceil((Math.hypot((next.lat - points[i].lat) * 111_320, (next.lng - points[i].lng) * 111_320 * Math.cos((points[i].lat * Math.PI) / 180))) / 14));
          for (let k = 1; k < steps; k++) dense.push({ lat: points[i].lat + ((next.lat - points[i].lat) * k) / steps, lng: points[i].lng + ((next.lng - points[i].lng) * k) / steps });
        }
        const bandOf = (q: LatLng) => Math.max(0, Math.min(BANDS - 1, Math.floor(Math.min(1, depth(q.lat, q.lng)) * BANDS)));
        let run: LatLng[] = [];
        let band = -1;
        const flush = () => {
          if (run.length >= 2 && band >= 0) {
            const d = (band + 0.5) / BANDS;
            lines.push(new google.maps.Polyline({
              map, path: run, clickable: false, zIndex: 3, geodesic: false,
              strokeColor: colors[cls] ?? colors[1], strokeOpacity: 0.14 + 0.86 * d ** 3, strokeWeight: Math.max(0.8, full[cls] * (0.12 + 0.88 * d ** 4)), // thins fast once it is under the water, then stays hair-thin to the middle
            }));
          }
        };
        for (const q of dense) {
          const b = bandOf(q);
          if (b !== band) { if (run.length) { const last = run[run.length - 1]; flush(); run = [last]; } band = b; }
          run.push(q);
        }
        flush();
      }
      drawn.set(key, lines);
    }
  }, [allFlood, view, zoomNow, look, floodRoads, !!nav]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    floodShapes.current.forEach((shape, key) => {
      const [, n, k] = key.split(':').map(Number);
      const alpha = floodLayerAlphas(look.floodOpacity, n, look.floodEdge)[k] ?? look.floodOpacity;
      shape.setOptions({ fillColor: floodLayerColor(look, k, alpha), fillOpacity: alpha, strokeColor: look.floodFill, strokeOpacity: 0, strokeWeight: 0 });
    });
  }, [look]);

  // zoomed out past the city: its irradiated zones clear off the map, and come back as you zoom in
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const target = zoomNow >= CITY_ZOOM ? map : null;
    // the clouds stay while the city does; their icons and tags fall off ten zoom levels back from the closest
    const tags = zoomNow >= TAG_ZOOM ? map : null;
    extras.current.forEach((x) => {
      x.handle?.setMap(x.clouds ? tags : target);
      x.circle?.setMap(target);
      x.clouds?.forEach((c) => c.setMap(target));
    });
  }, [zoomNow, wasteland, look]);

  // the names of the big regions, while zoomed out: continents, then countries, then states
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const levels = levelsAt(zoomNow);
    const wanted = new Map<string, RegionLabel>();
    // the biggest places first; a label that would land on top of one already placed (on screen, at this zoom) is left out until you zoom in
    const world = 256 * 2 ** zoomNow;
    const toPixels = ({ lat, lng }: LatLng) => {
      const sin = Math.sin((lat * Math.PI) / 180);
      return { x: ((lng + 180) / 360) * world, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world };
    };
    const SIZE = { continent: { px: 30, spacing: 6 }, country: { px: 20, spacing: 4 }, state: { px: 15, spacing: 3 } } as const;
    const boxes: { x: number; y: number; w: number; h: number }[] = [];
    const ranked = [...regionLabels].sort((x, y) => y.weight - x.weight);
    for (const label of ranked) {
      if (!levels.includes(label.level)) continue;
      if (label.level === 'country' && zoomNow >= 6 && label.iso === 'US') continue; // the states take over
      const { lat, lng } = label.position;
      if (view && !boundsContain(view, lat, lng, 0.2)) continue;
      const at = toPixels(label.position);
      const font = SIZE[label.level];
      const box = { x: at.x, y: at.y, w: label.name.length * (font.px * 0.62 + font.spacing) + 16, h: font.px * 1.5 };
      if (boxes.some((o) => Math.abs(o.x - box.x) < (o.w + box.w) / 2 && Math.abs(o.y - box.y) < (o.h + box.h) / 2)) continue;
      boxes.push(box);
      wanted.set(`${label.level}:${label.name}`, label);
    }
    regionMarkers.current.forEach((handle, key) => {
      if (wanted.has(key)) return;
      handle.setMap(null);
      regionMarkers.current.delete(key);
    });
    wanted.forEach((label, key) => {
      if (regionMarkers.current.has(key)) return;
      const el = document.createElement('div');
      el.className = `rm-region rm-region-${label.level}${label.canon ? ' rm-region-canon' : ''}`;
      el.textContent = label.name;
      const handle = createHtmlMarker({ position: label.position, element: el, zIndex: 5 });
      handle.setMap(map);
      regionMarkers.current.set(key, handle);
    });
  }, [regionLabels, zoomNow, view]);

  // places you have been to are marked
  useEffect(() => {
    const byId = new Map(locations.map((l) => [l.id, l]));
    pins.current.forEach((p, id) => {
      p.el.classList.toggle('rm-pin-visited', visited.has(id));
      markCleared(p.el, cleared.has(id), waitingLine(waiting?.get(id)).toLowerCase());
      const mine = byId.get(id);
      if (mine?.personal) {
        // their own places: the destination turns into a kept pin once reached, and a renamed place shows its new name
        p.el.classList.toggle('rm-pin-target', !mine.personal.saved);
        const title = p.el.querySelector('.rm-pin-label b');
        if (title && title.textContent !== mine.name) title.textContent = mine.name;
      }
    });
  }, [visited, cleared, locations, hiddenCategories]);

  // the chosen place: highlight it and move to it
  useEffect(() => {
    pins.current.forEach((p, id) => p.el.classList.toggle('rm-pin-selected', id === selectedId));
    vault.current?.el.classList.toggle('rm-pin-selected', selectedId === VAULT_ID);
    // move to the place only when the choice changes: new places arriving as you travel must not drag the map back to it
    if (selectedId === lastPanned.current) return;
    lastPanned.current = selectedId;
    const map = mapRef.current;
    const target = selectedId === VAULT_ID ? vault.current?.position : selectedId ? (pins.current.get(selectedId)?.position ?? locations.find((l) => l.id === selectedId)?.position) : null;
    if (map && target) {
      map.panTo(target);
      if ((map.getZoom() ?? 0) < PICK_ZOOM) map.setZoom(PICK_ZOOM);
    }
  }, [selectedId, locations, hiddenCategories, wasteland]);

  // a marker that scrolls into view while selected is highlighted too
  useEffect(() => {
    pins.current.forEach((p, id) => p.el.classList.toggle('rm-pin-selected', id === selectedId));
  }, [selectedId, view]);
  // you: a marker where you stand
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!player) {
      you.current?.handle.setMap(null);
      you.current = null;
      return;
    }
    if (!you.current) {
      const el = playerElement();
      const handle = createHtmlMarker({ position: player, element: el, zIndex: 60 });
      handle.setMap(map);
      you.current = { handle, el };
    } else {
      you.current.handle.setPosition(player);
    }
  }, [player, wasteland]);

  // fast travel: a dotted route, and you walking it
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !travel || !you.current) return;
    const marker = you.current;
    const { from, to, durationMs } = travel;
    marker.el.classList.add('rm-player-moving');
    holder.current?.classList.add('rm-travelling'); // labels step aside while you walk

    const route = new google.maps.Polyline({
      map,
      path: [from, to],
      strokeOpacity: 0,
      icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, strokeColor: look.ink, scale: 3 }, offset: '0', repeat: '14px' }],
    });
    map.fitBounds({ north: Math.max(from.lat, to.lat), south: Math.min(from.lat, to.lat), east: Math.max(from.lng, to.lng), west: Math.min(from.lng, to.lng) }, 90);

    let raf = 0;
    const startedAt = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      const k = ease(t);
      marker.handle.setPosition({ lat: from.lat + (to.lat - from.lat) * k, lng: from.lng + (to.lng - from.lng) * k });
      if (t < 1) raf = requestAnimationFrame(step);
      else onArriveRef.current();
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      route.setMap(null);
      marker.el.classList.remove('rm-player-moving');
      holder.current?.classList.remove('rm-travelling');
    };
  }, [travel, look]);

  // driving navigation. The streets are not drawn on this map, so the way is: the whole route as a thin line, and ahead of you a bright path that
  // pulses and runs with chevrons toward the next turns.
  const ahead = useRef<{ halo: google.maps.Polyline; line: google.maps.Polyline } | null>(null);
  // when a route starts the map first pulls back to show all of it for a moment, then settles into the close-up that follows you
  const overviewUntil = useRef(0);
  // pinching to zoom out while driving is allowed at any point (the map keeps following you, at the zoom the person chose)
  const userZoomed = useRef(false);
  const autoZoomAt = useRef(0);
  const playerRef = useRef(player);
  useEffect(() => { playerRef.current = player; }, [player]);
  /** The whole route is shown once, as the navigation starts: a route worked out again on the way (off the road, or walking turned on) is drawn without zooming out and back. */
  const overviewShown = useRef(false);
  useEffect(() => { if (!nav) overviewShown.current = false; }, [!!nav]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !nav || nav.path.length < 2) return;
    const first = !overviewShown.current;
    overviewShown.current = true;
    // the route is drawn brighter than the map's own ink while navigating, and its pulse only ever goes between bright and brighter
    const routeColor = look.id === 'pipboy' ? '#b8ffd6' : look.ink;
    const halo = new google.maps.Polyline({ map, path: nav.path, strokeColor: '#000000', strokeOpacity: 0.3, strokeWeight: 8, zIndex: 20 });
    const thin = new google.maps.Polyline({ map, path: nav.path, strokeColor: routeColor, strokeOpacity: 0.85, strokeWeight: 3, zIndex: 21 });
    const aheadHalo = new google.maps.Polyline({ map, path: [], strokeColor: '#000000', strokeOpacity: 0.3, strokeWeight: 14, zIndex: 22 });
    const aheadLine = new google.maps.Polyline({
      map, path: [], strokeColor: routeColor, strokeOpacity: 1, strokeWeight: 7, zIndex: 23,
      icons: [{ icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 2.6, strokeColor: '#000000', strokeWeight: 1, fillColor: '#ffffff', fillOpacity: 0.95 }, offset: '0px', repeat: '46px' }],
    });
    ahead.current = { halo: aheadHalo, line: aheadLine };
    holder.current?.classList.add('rm-navigating');
    lastDrag.current = 0;
    const OVERVIEW_MS = 3200;
    const box = new google.maps.LatLngBounds();
    nav.path.forEach((p) => box.extend(p));
    // the whole route is shown first, north up and not shifted (the close-up that follows turns and shifts the map layer, which is bigger than the screen): the padding leaves out the part
    // of the layer that is off the screen, so the route is all on the screen, with room at the top for the turn banner and at the bottom for the bar
    if (first) { holder.current?.classList.add('rm-nav-overview'); overviewUntil.current = Date.now() + OVERVIEW_MS; }
    const fitAll = () => {
      const host = holder.current, screenBox = host?.parentElement;
      if (!host || !screenBox) return;
      google.maps.event.trigger(map, 'resize');
      autoZoomAt.current = Date.now();
      const w = screenBox.clientWidth, h = screenBox.clientHeight, dx = Math.max(0, (host.clientWidth - w) / 2), dy = Math.max(0, (host.clientHeight - h) / 2);
      map.fitBounds(box, { top: dy + 150, bottom: dy + 190, left: dx + 56, right: dx + 56 });
    };
    if (first) fitAll();
    const refit = first ? window.setTimeout(fitAll, 220) : 0;
    if (first) userZoomed.current = false;
    const settle = first ? window.setTimeout(() => {
      holder.current?.classList.remove('rm-nav-overview');
      overviewUntil.current = 0;
      headingNow.current?.(true);   // (turned to the way ahead with the close-up, not a few turns later)
      const here = playerRef.current;
      if (!here) return;
      map.panTo(here);
      if (!userZoomed.current) { autoZoomAt.current = Date.now(); map.setZoom(17); }
    }, OVERVIEW_MS) : 0;
    // the pulse and the running chevrons
    let raf = 0;
    const started = performance.now();
    const pulse = (now: number) => {
      const t = (now - started) / 1000;
      const k = 0.5 + 0.5 * Math.sin(t * 4.2);
      aheadLine.setOptions({
        strokeOpacity: 0.9 + 0.1 * k, strokeWeight: 6 + 3 * k,
        icons: [{ icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 2.4 + 0.6 * k, strokeColor: '#000000', strokeWeight: 1, fillColor: '#ffffff', fillOpacity: 0.95 }, offset: `${Math.floor((t * 34) % 46)}px`, repeat: '46px' }],
      });
      aheadHalo.setOptions({ strokeOpacity: 0.26 + 0.1 * k });
      raf = requestAnimationFrame(pulse);
    };
    raf = requestAnimationFrame(pulse);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      window.clearTimeout(refit);
      holder.current?.classList.remove('rm-nav-overview');
      overviewUntil.current = 0;
      halo.setMap(null);
      thin.setMap(null);
      aheadHalo.setMap(null);
      aheadLine.setMap(null);
      ahead.current = null;
      holder.current?.classList.remove('rm-navigating');
    };
  }, [nav?.path, look]);

  // the path ahead: from you all the way to the destination. The only turn arrow is the one in the navigation's top bar: none on the street corners.
  useEffect(() => {
    const map = mapRef.current;
    const live = ahead.current;
    if (!map || !nav || !live) return;
    const route: LatLng[] = [];
    if (player) route.push(player);
    for (let i = nav.step; i < nav.steps.length; i++) {
      const st = nav.steps[i];
      const pts = st.path.length ? st.path : [st.start, st.end];
      // for the step you are on, start from the point of it nearest you
      let from = 0;
      if (i === nav.step && player) {
        let best = Infinity;
        pts.forEach((q, j) => { const d = distanceMeters(player, q); if (d < best) { best = d; from = j; } });
      }
      for (let j = from; j < pts.length; j++) route.push(pts[j]);
    }
    live.line.setPath(route);
    live.halo.setPath(route);
  }, [nav?.step, nav?.steps, player]);

  // heading up, as the navigation apps do: the map turns around you so the way ahead is always straight up the screen. The map's own tiles cannot be rotated, so the
  // whole map layer is turned (made larger than the screen so its corners never show) and the icons are turned back to stand upright.
  const heading = useRef(0);
  const walkZoomed = useRef(false);
  const navigatingNow = !!nav;
  navLive.current = navigatingNow;
  recenterRef.current = () => {
    const map = mapRef.current, p = playerRef.current;
    if (!map || !p || !nav) return;
    overviewUntil.current = 0; userZoomed.current = false; autoZoomAt.current = Date.now();
    map.panTo(p); map.setZoom(nav.walking ? 20 : 17);
  };
  useEffect(() => {
    const map = mapRef.current;
    const host = holder.current;
    const screenBox = host?.parentElement;
    if (!map || !host || !screenBox || !navigatingNow) return;
    const size = () => {
      const w = screenBox.clientWidth, h = screenBox.clientHeight;
      const shift = Math.round(h * 0.18); // you stand lower than the middle of the screen, so the way ahead shows
      const d = Math.ceil(Math.hypot(w, h) + 2 * shift); // big enough that the turned layer covers every corner even after the shift
      host.style.setProperty('--nav-d', `${d}px`);
      host.style.setProperty('--nav-shift', `${shift}px`);
    };
    size();
    // turning the phone (or any change in the size of the screen) while navigating: the turned layer is made the right size again and the map told, so it does not stick at the old size
    const resized = () => { size(); window.setTimeout(() => { size(); google.maps.event.trigger(map, 'resize'); const p = playerRef.current; if (p) map.panTo(p); }, 120); };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resized) : null;
    ro?.observe(screenBox);
    window.addEventListener('orientationchange', resized);
    window.visualViewport?.addEventListener('resize', resized);
    host.classList.add('rm-nav-rot');
    // the map's own touch handling is off (a finger would move the turned map the wrong way); the map follows you, and two fingers zoom it (done below, so it works on the turned layer too)
    map.setOptions({ gestureHandling: 'none' });
    const pts = new Map<number, { x: number; y: number }>();
    let base = 0;
    const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const down = (e: PointerEvent) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) base = gap(); };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size !== 2 || base <= 0) return;
      const ratio = gap() / base;
      const z = map.getZoom() ?? 17;
      if (ratio > 1.28 && z < 21) { userZoomed.current = true; autoZoomAt.current = 0; map.setZoom(z + 1); base = gap(); }
      else if (ratio < 0.78 && z > 11) { userZoomed.current = true; autoZoomAt.current = 0; map.setZoom(z - 1); base = gap(); }
    };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); base = 0; };
    screenBox.addEventListener('pointerdown', down, true); screenBox.addEventListener('pointermove', move, true);
    screenBox.addEventListener('pointerup', up, true); screenBox.addEventListener('pointercancel', up, true);
    screenBox.style.touchAction = 'none';
    window.addEventListener('resize', resized);
    return () => {
      window.removeEventListener('resize', resized);
      window.removeEventListener('orientationchange', resized);
      window.visualViewport?.removeEventListener('resize', resized);
      ro?.disconnect();
      screenBox.removeEventListener('pointerdown', down, true); screenBox.removeEventListener('pointermove', move, true);
      screenBox.removeEventListener('pointerup', up, true); screenBox.removeEventListener('pointercancel', up, true);
      screenBox.style.touchAction = '';
      host.classList.remove('rm-nav-rot');
      host.style.removeProperty('--nav-d'); host.style.removeProperty('--nav-shift'); host.style.removeProperty('--nav-rot');
      map.setOptions({ gestureHandling: 'greedy' });
      heading.current = 0;
      walkZoomed.current = false;
      userZoomed.current = false;
    };
  }, [navigatingNow]);
  /** Turns the map to the way ahead now (see the effect below): `snap` goes the whole way at once, as when the overview of the route ends, instead of swinging a part of the way with each position. */
  const headingNow = useRef<((snap: boolean) => void) | null>(null);
  /** The way the trip has actually been going (from the last two positions that were far enough apart), to point the map by when that is against the route ahead. */
  const moveHeading = useRef<{ deg: number; at: number } | null>(null);
  const lastTrack = useRef<LatLng | null>(null);
  useEffect(() => {
    const host = holder.current;
    if (!host || !nav || !player) return;
    {
      const prev = lastTrack.current;
      if (!prev) lastTrack.current = player;
      else if (distanceMeters(prev, player) >= 8) {
        const rr = Math.PI / 180;
        const yy = Math.sin((player.lng - prev.lng) * rr) * Math.cos(player.lat * rr);
        const xx = Math.cos(prev.lat * rr) * Math.sin(player.lat * rr) - Math.sin(prev.lat * rr) * Math.cos(player.lat * rr) * Math.cos((player.lng - prev.lng) * rr);
        moveHeading.current = { deg: (Math.atan2(yy, xx) / rr + 360) % 360, at: Date.now() };
        lastTrack.current = player;
      }
    }
    const apply = (snap: boolean) => {
    if (Date.now() < overviewUntil.current) return; // the overview of the whole route is north up
    // the way ahead: toward the first point of the route that is a little way off (a few turns of the road are ignored, so the map does not shake)
    // (only points still AHEAD of you count: the steps' lines begin behind you, so the nearest point of the route is found first and the way ahead is measured from there)
    const line: LatLng[] = [];
    for (let i = nav.step; i < nav.steps.length && line.length < 400; i++) { const st = nav.steps[i]; line.push(...(st.path.length ? st.path : [st.start, st.end])); }
    let from = 0;
    {
      const ky = 110_540, kx = 111_320 * Math.cos((player.lat * Math.PI) / 180);
      let bestD = Infinity;
      for (let j = 0; j + 1 < line.length; j++) {
        const ax = (line[j].lng - player.lng) * kx, ay = (line[j].lat - player.lat) * ky, bx = (line[j + 1].lng - player.lng) * kx, by = (line[j + 1].lat - player.lat) * ky;
        const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
        const dd = Math.hypot(ax + dx * t, ay + dy * t);
        if (dd < bestD - 1e-6) { bestD = dd; from = j + 1; }
      }
    }
    let target: LatLng | null = null;
    let walked = 0;
    let last = player;
    for (let j = from; j < line.length; j++) {
      const q = line[j];
      walked += distanceMeters(last, q); last = q;
      if (walked >= 35 && distanceMeters(player, q) >= 25) { target = q; break; }
    }
    if (!target) return;
    const r = Math.PI / 180;
    const y = Math.sin((target.lng - player.lng) * r) * Math.cos(target.lat * r);
    const x = Math.cos(player.lat * r) * Math.sin(target.lat * r) - Math.sin(player.lat * r) * Math.cos(target.lat * r) * Math.cos((target.lng - player.lng) * r);
    let bearing = (Math.atan2(y, x) / r + 360) % 360;
    // going the other way from the route ahead (a wrong turn, a U-turn): the map is pointed the way the trip is going, until a new route is worked out and the way ahead is the way again
    {
      const mv = moveHeading.current;
      if (mv && Date.now() - mv.at < 6000 && Math.abs(((mv.deg - bearing + 540) % 360) - 180) > 100) bearing = mv.deg;
    }
    // the shortest way round from where the map is turned to now, and a gentle approach so it swings rather than jumps
    let delta = ((bearing - (heading.current % 360)) % 360 + 540) % 360 - 180;
    if (Math.abs(delta) < 1.5) delta = 0;
    heading.current += snap ? delta : delta * 0.6;
    host.style.setProperty('--nav-rot', `${(-heading.current).toFixed(1)}deg`);
    host.style.setProperty('--nav-unrot', `${heading.current.toFixed(1)}deg`);
    };
    headingNow.current = apply;
    apply(false);
  }, [nav?.step, nav?.steps, player]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !nav || !player) return;
    if (Date.now() - lastDrag.current < 8000) return;
    if (Date.now() < overviewUntil.current) return;
    map.panTo(player);
    // walking: the route is shown close in; turned back to driving it eases out again
    if (walkZoomed.current !== !!nav.walking) { walkZoomed.current = !!nav.walking; userZoomed.current = false; autoZoomAt.current = Date.now(); map.setZoom(nav.walking ? 20 : 17); }
    else if (!userZoomed.current && (map.getZoom() ?? 0) < 16) { autoZoomAt.current = Date.now(); map.setZoom(nav.walking ? 20 : 17); }
  }, [nav, player]);

  return <div ref={holder} className="rm-map" role="application" aria-label="Wasteland map" />;
}
