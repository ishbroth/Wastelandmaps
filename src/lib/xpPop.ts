// "+4 XP": a small green-screen popup that rises and fades whenever experience is awarded. Anything may call showXp; the popups component (mounted once) draws them.
export const XP_EVENT = 'rm-xp';
export function showXp(points: number | undefined | null): void {
  if (!points || points <= 0 || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(XP_EVENT, { detail: Math.round(points) }));
}
