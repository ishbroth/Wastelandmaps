// Linking with ElderMaps (docs/app-link.md): only the native apps offer it, and only when the other app is installed on this phone.
import { AppLauncher } from '@capacitor/app-launcher';
import { db } from './account';
import { isNative } from './native';

const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://tdwikatzogfwfssyzmlw.supabase.co';
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
/** The other app's own address (its sign-in scheme). */
const OTHER_SCHEME = 'com.eldermaps.app://';

let installed: boolean | null = null;
/** Is the other game installed on this phone? (Never true on the web.) */
export async function otherAppInstalled(): Promise<boolean> {
  if (!isNative()) return false;
  if (installed !== null) return installed;
  try { installed = (await AppLauncher.canOpenUrl({ url: OTHER_SCHEME })).value === true; } catch { installed = false; }
  return installed;
}

export type LinkResult = { ok: true; created: boolean; imported: number } | { ok: false; message: string };

/** Links with the ElderMaps account of this email and its four-digit number: the other game checks them, this game makes (or finds) the account with the same email, and the places both know carry over. */
export async function linkWithOtherGame(email: string, digits: string): Promise<LinkResult> {
  try {
    const res = await fetch(`${URL}/functions/v1/partner-link`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON as string, Authorization: `Bearer ${ANON}` }, body: JSON.stringify({ email: email.trim().toLowerCase(), digits }) });
    const b = (await res.json().catch(() => ({}))) as { ok?: boolean; created?: boolean; imported?: number; error?: string; left?: number };
    if (b.ok) return { ok: true, created: !!b.created, imported: b.imported ?? 0 };
    if (b.error === 'locked') return { ok: false, message: 'ElderMaps says this account is locked. Open ElderMaps to unlock it first.' };
    if (b.error === 'wrong') return { ok: false, message: `That email and number do not match your ElderMaps account.${typeof b.left === 'number' && b.left > 0 ? ` ${b.left} ${b.left === 1 ? 'try' : 'tries'} left.` : ''}` };
    return { ok: false, message: 'Linking did not go through. Check your connection and try again.' };
  } catch { return { ok: false, message: 'Linking did not go through. Check your connection and try again.' }; }
}

let lastSync = 0;
/** Catches up with what was found in the linked game (the server does nothing for an account that is not linked). At most once a minute. */
export async function syncPartner(): Promise<void> {
  if (Date.now() - lastSync < 60000) return;
  lastSync = Date.now();
  try { const { data } = await db().auth.getSession(); if (data.session) await db().functions.invoke('partner-sync', { body: {} }); } catch { /* it catches up next time */ }
}
