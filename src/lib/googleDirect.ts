// With the phone's own networking switched on (CapacitorHttp, for background discovery), the web view's requests go out without the page they came from, and Google's Places service refuses a request that
// names no website ("Permission denied on the service"): the key is allowed for wastelandmaps.com, not for nothing. Two things are done for requests to Google's own hosts:
//   1. fetch is sent the web view's way (Capacitor keeps the browser's own as CapacitorWebFetch), with the page attached;
//   2. whatever still goes through the phone's networking (fetch if the original is missing, or an XMLHttpRequest) is given the website as its Referer, which the phone's networking allows and a browser does not.
// Everything else still goes through the phone's networking.

const GOOGLE_HOST = /^https?:\/\/([a-z0-9-]+\.)*(googleapis\.com|google\.com|gstatic\.com)(\/|$)/i;
const SITE = 'https://wastelandmaps.com/';
const urlOf = (input: RequestInfo | URL): string => (typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);

export function keepGoogleInTheBrowser(): void {
  const w = window as unknown as { CapacitorWebFetch?: typeof fetch; __googleDirect?: boolean };
  if (w.__googleDirect) return;
  w.__googleDirect = true;
  const nativeFetch = window.fetch.bind(window), webFetch = w.CapacitorWebFetch ? w.CapacitorWebFetch.bind(window) : null;
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (!GOOGLE_HOST.test(urlOf(input))) return nativeFetch(input, init);
    if (webFetch) return webFetch(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    if (!headers.has('Referer')) headers.set('Referer', SITE);
    return nativeFetch(input, { ...init, headers });
  };
  // an XMLHttpRequest that Capacitor has taken over carries the website with it (in a real browser the header is simply ignored)
  const proto = window.XMLHttpRequest?.prototype;
  if (proto) {
    const open = proto.open;
    proto.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
      (open as (...a: unknown[]) => void).call(this, method, url, ...rest);
      if (GOOGLE_HOST.test(String(url))) { try { this.setRequestHeader('Referer', SITE); } catch { /* not allowed here */ } }
    } as typeof proto.open;
  }
}
