// The words of the app in the language of the person's phone, made the cheap way: the page is watched, the app's own words (never an address, a name or an email) are collected, numbers are lifted out,
// and each distinct text is translated once for everyone by the `translate` function and kept (on the phone too), so a text is paid for only the first time anyone in that language reads it.
// English phones, and languages not on the list, do nothing at all. To force a language or turn this off: localStorage 'wastelandmaps:lang' = 'en' (or a code from the list).

import { db } from './account';

export const TRANSLATED = ['es', 'pt', 'fr', 'de', 'ja', 'el', 'it', 'nl', 'sv', 'no', 'da', 'pl', 'ru', 'ar'];
const KEY_LANG = 'wastelandmaps:lang';

/** The language to show: the one chosen, else the phone's own, if it is on the list; null for English or any other. */
export function wantedLanguage(): string | null {
  let pick = '';
  try { pick = new URLSearchParams(window.location.search).get('lang') ?? localStorage.getItem(KEY_LANG) ?? ''; } catch { /* fine */ }
  const raw = (pick || (typeof navigator !== 'undefined' ? navigator.languages?.[0] ?? navigator.language : '') || 'en').toLowerCase();
  const base = raw.split('-')[0].replace(/^(nb|nn)$/, 'no');
  return TRANSLATED.includes(base) ? base : null;
}

const N = '[#]';
const lift = (text: string): { key: string; nums: string[] } => { const nums: string[] = []; return { key: text.replace(/\d[\d,.]*/g, (m) => { nums.push(m); return N; }), nums }; };
const lower = (text: string, nums: string[]): string => { let i = 0; return text.replace(/\[#\]/g, () => nums[i++] ?? ''); };

// what is never sent: an address, an email, anything that looks like a person's own
const PERSONAL = /@|\d{1,5}\s+[\p{L}.' -]{3,}\s(st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|way|ct|court|pl|place|hwy)\b|\b[a-z0-9._-]+\.(com|net|org|io)\b/iu;
const SKIP = 'script, style, noscript, canvas, svg, input, textarea, select, option, code, [translate="no"], .notranslate, .gm-style, .em-pin, .em-label, .em-sea';

let lang: string | null = null;
let cache: Record<string, string> = {};
const queue = new Set<Text | Element>();
const original = new WeakMap<Text, string>();
const shown = new WeakMap<Text, string>();
const tried = new Set<string>(); // (texts asked for in this visit, so a text that could not be translated is not asked again and again)
let timer = 0;
/** Arabic reads right to left: the text itself is set that way (each piece of text finds its own direction from its letters) while the layout of the page is left exactly as it is. */
const fixDirection = (el: HTMLElement | null): void => {
  if (!el || el.dataset.rtl) return;
  el.dataset.rtl = '1';
  if (/flex|grid/.test(getComputedStyle(el).display)) el.style.unicodeBidi = 'plaintext'; else el.dir = 'auto';
};
let busy = false;

const keep = (): void => { try { const keys = Object.keys(cache); if (keys.length > 4000) { cache = Object.fromEntries(keys.slice(-3000).map((k) => [k, cache[k]])); } localStorage.setItem(`wastelandmaps:tr:${lang}`, JSON.stringify(cache)); } catch { /* fine */ } };

const worthy = (t: string): boolean => /\p{L}/u.test(t) && t.trim().length > 2 && t.length < 700 && !PERSONAL.test(t);

function collect(root: Node, into: Text[]): void {
  if (root.nodeType === Node.TEXT_NODE) { const p = root.parentElement; if (p && !p.closest(SKIP) && worthy(root.nodeValue ?? '')) into.push(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (el.matches(SKIP)) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => { const p = n.parentElement; return p && !p.closest(SKIP) && worthy(n.nodeValue ?? '') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
  for (let n = w.nextNode(); n; n = w.nextNode()) into.push(n as Text);
}

async function fetchTranslations(texts: string[]): Promise<void> {
  for (let i = 0; i < texts.length; i += 30) {
    const part = texts.slice(i, i + 30);
    try {
      const { data, error } = await db().functions.invoke('translate', { body: { lang, texts: part } });
      const back = (data as { texts?: string[] } | null)?.texts;
      if (error || !back || back.length !== part.length) continue;
      part.forEach((t, k) => { if (back[k] && back[k] !== t) cache[t] = back[k]; });
    } catch { /* English stays */ }
  }
  keep();
}

async function flush(): Promise<void> {
  if (!lang || busy) return;
  busy = true;
  const nodes: Text[] = [];
  for (const q of queue) collect(q, nodes);
  queue.clear();
  // each text node: its English (kept as first seen, or re-read when the app changed it), its key without numbers
  const jobs: { node: Text; english: string; key: string; nums: string[]; lead: string; trail: string }[] = [];
  for (const node of nodes) {
    const now = node.nodeValue ?? '';
    if (shown.get(node) === now) continue; // (this is already our own translation)
    original.set(node, now);
    const core = now.trim();
    const { key, nums } = lift(core);
    jobs.push({ node, english: now, key, nums, lead: now.slice(0, now.indexOf(core)), trail: now.slice(now.indexOf(core) + core.length) });
  }
  // the words of buttons, tips and fields
  const attrs: { el: Element; a: 'title' | 'aria-label' | 'placeholder'; key: string; nums: string[] }[] = [];
  for (const el of document.querySelectorAll('[title], [aria-label], [placeholder]')) {
    if (el.closest(SKIP) && !el.matches('input, textarea')) continue;
    for (const at of ['title', 'aria-label', 'placeholder'] as const) {
      const v = el.getAttribute(at);
      if (!v || !worthy(v) || el.getAttribute(`data-tr-${at}`) === v) continue;
      const { key, nums } = lift(v.trim());
      attrs.push({ el, a: at, key, nums });
    }
  }
  const missing = [...new Set([...jobs.map((j) => j.key), ...attrs.map((j) => j.key)].filter((k) => cache[k] === undefined && !tried.has(k)))];
  for (const k of missing) tried.add(k);
  if (missing.length) await fetchTranslations(missing);
  for (const j of jobs) {
    const tr = cache[j.key];
    if (!tr || !j.node.isConnected) continue;
    const out = j.lead + lower(tr, j.nums) + j.trail;
    shown.set(j.node, out);
    j.node.nodeValue = out;
    if (lang === 'ar') fixDirection(j.node.parentElement);
  }
  for (const j of attrs) { const tr = cache[j.key]; if (tr) { const out = lower(tr, j.nums); j.el.setAttribute(j.a, out); j.el.setAttribute(`data-tr-${j.a}`, out); } }
  busy = false;
}

const schedule = (n: Node): void => { queue.add(n as Text | Element); window.clearTimeout(timer); timer = window.setTimeout(() => void flush(), 180); };

/** A spoken direction in the phone's language, from the same shared store of translations (a text is paid for once, the first time anyone needs it). Waits a couple of seconds at most: after that the English is
 * said, and the translation, once it arrives, is there for the next time. Null: English (the phone is English, the text is personal, or it could not be had). */
export async function translateForVoice(text: string): Promise<{ text: string; lang: string } | null> {
  if (!lang || PERSONAL.test(text)) return null;
  const l = lang;
  const { key, nums } = lift(text.trim());
  if (cache[key] === undefined) await Promise.race([fetchTranslations([key]), new Promise((r) => window.setTimeout(r, 2500))]);
  const tr = cache[key];
  return tr ? { text: lower(tr, nums), lang: l } : null;
}

/** Begins translating the page into the phone's language (does nothing for English). Called once, after the app is drawn. */
export function startAutoTranslate(): void {
  lang = wantedLanguage();
  if (!lang || typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  try { cache = JSON.parse(localStorage.getItem(`wastelandmaps:tr:${lang}`) ?? '{}') as Record<string, string>; } catch { cache = {}; }
  const root = document.getElementById('root') ?? document.body;
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') { if (shown.get(m.target as Text) !== (m.target as Text).nodeValue) schedule(m.target); }
      else for (const n of m.addedNodes) schedule(n);
    }
  }).observe(root, { childList: true, subtree: true, characterData: true });
  schedule(root);
}
