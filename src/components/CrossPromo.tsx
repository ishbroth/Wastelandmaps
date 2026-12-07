import { isNative, openExternal, platform } from '../lib/native';

/** Remembers that the invitation was shown (it is shown once, on this device). */
export const PROMO_KEY = 'wastelandmaps:promo-eldermaps';
const EM_SITE = 'https://eldermaps.com';
const EM_APP_STORE = 'https://apps.apple.com/app/id6838120488';
const EM_PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.eldermaps.app';
/** Where the picture leads: for now the website for everyone (the app is not ready yet); the stores' addresses are kept for when it is. */
const USE_STORES = false;
const target = (): string => (!USE_STORES || !isNative() ? EM_SITE : platform() === 'android' ? EM_PLAY_STORE : EM_APP_STORE);

/** After the first level: an invitation to the other world, the one of the Gilded Age. */
export default function CrossPromo({ onClose }: { onClose: () => void }) {
  const BASE = import.meta.env.BASE_URL;
  return (
    <div className="rm-promo" role="dialog" aria-label="Another world" onClick={onClose}>
      <div className="rm-promo-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="rm-promo-x" aria-label="Close" onClick={onClose}>×</button>
        <h3>Enjoying your Alternate Future?</h3>
        <p>Check Out Your Alternate Past, a Gilded Age Where Magic and Dragons Rule the Realm of Earthriel...</p>
        <button type="button" className="rm-promo-go" aria-label="ElderMaps" onClick={() => { void openExternal(target()); onClose(); }}>
          <img src={`${BASE}promo/em-shield.webp`} alt="ElderMaps" draggable={false} />
        </button>
        <small>Tap the shield</small>
      </div>
    </div>
  );
}
