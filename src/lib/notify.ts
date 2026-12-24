// "Discovered: ..." notices. In the page they appear as a toast (App.tsx). Here is the other half: a system notification, on a phone or desktop,
// for when the page is in the background. It needs the person's permission, asked for when they switch AUTO-DISCOVER on. In the app the system's local
// notifications are used (the browser's Notification API does not exist in an iPhone's web view).

import { carAlert } from './carplay';
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative } from './native';
import { hapticsEnabled } from './haptics';

// With the phone in a pocket a notification is all there is to feel: it carries a tiny low thud (public/bump.wav, android res/raw/bump.wav), which is what makes a
// locked phone give a small tap. Turning the buzz off leaves the notification as it was.
let channel: Promise<void> | null = null;
async function bumped(): Promise<{ sound?: string; channelId?: string }> {
  if (!hapticsEnabled()) return {};
  channel ??= LocalNotifications.createChannel({ id: 'bump', name: 'Discoveries', importance: 3, vibration: true, sound: 'bump.wav' }).catch(() => undefined);   // (Android only: elsewhere it is refused, and nothing is lost)
  await channel;
  return { sound: 'bump.wav', channelId: 'bump' };
}

/** Asks for permission (once) and readies the service worker. True if notifications can be shown. */
export async function enableNotifications(): Promise<boolean> {
  if (isNative()) {
    try {
      const current = await LocalNotifications.checkPermissions();
      if (current.display === 'granted') return true;
      return (await LocalNotifications.requestPermissions()).display === 'granted';
    } catch {
      return false;
    }
  }
  if (typeof Notification === 'undefined') return false;
  try {
    if (Notification.permission === 'default') await Notification.requestPermission();
    if (Notification.permission !== 'granted') return false;
    if ('serviceWorker' in navigator) await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
    return true;
  } catch {
    return false;
  }
}

/** A system notification, if allowed and the page is not in front (the toast covers that case). */
export async function pushNotice(title: string, body: string, clearId?: string): Promise<void> {
  carAlert(title, body); // on a car's screen too, when one is connected
  if (isNative()) {
    if (!document.hidden) return;
    try {
      if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
      await LocalNotifications.schedule({ notifications: [{ id: Math.floor(Date.now() % 2_000_000_000), title, body, extra: clearId ? { clearId } : undefined, ...(await bumped()) }] });
    } catch { /* the toast already told them */ }
    return;
  }
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return;
  try {
    const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (registration) await registration.showNotification(title, { body, tag: 'discovery' });
    else new Notification(title, { body });
  } catch { /* the toast already told them */ }
}

/** Calls back with the place when someone taps a "clear the area now" notification (in the app; the page shows its own prompt). */
export function onNoticeTapped(cb: (clearId: string) => void): () => void {
  if (!isNative()) return () => {};
  let handle: { remove: () => Promise<void> } | null = null;
  let gone = false;
  void LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const id = (event.notification.extra as { clearId?: string } | undefined)?.clearId;
    if (id) cb(id);
  }).then((h) => { if (gone) void h.remove(); else handle = h; });
  return () => { gone = true; void handle?.remove(); };
}
