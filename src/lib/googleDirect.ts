// With the phone's own networking switched on (CapacitorHttp, for background discovery), the web view's requests go out without the page they came from, and Google's Places service refuses a request that
// names no website ("Permission denied on the service"): the key is allowed for wastelandmaps.com, not for nothing. Requests to Google's own hosts are therefore sent the web view's way (the browser's own
// fetch, which Capacitor keeps as CapacitorWebFetch), with the page attached; everything else still goes through the phone's networking.

const GOOGLE_HOST = /^https?:\/\/([a-z0-9-]+\.)*(googleapis\.com|google\.com|gstatic\.com)(\/|$)/i;
const urlOf = (input: RequestInfo | URL): string => (typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);

export function keepGoogleInTheBrowser(): void {
  const w = window as unknown as { CapacitorWebFetch?: typeof fetch; __googleDirect?: boolean };
  if (w.__googleDirect || !w.CapacitorWebFetch) return;
  w.__googleDirect = true;
  const nativeFetch = window.fetch.bind(window), webFetch = w.CapacitorWebFetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => (GOOGLE_HOST.test(urlOf(input)) ? webFetch(input, init) : nativeFetch(input, init));
}
