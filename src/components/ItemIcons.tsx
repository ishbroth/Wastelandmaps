// Small drawn icons for the things loot buys: a stimpak (a Fallout-style hypodermic syringe, its barrel full) and a Jet inhaler.
// They take the colour of the text round them.

export function StimpakIcon({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="rm-item-icon">
      {/* a hypodermic syringe laid along a diagonal: thumb rest and plunger, finger flange, the barrel full of fluid with its marks, the collar and the needle */}
      <g transform="rotate(-45 12 12)">
        <path d="M2.4 8.6v6.8M2.4 12H6" strokeWidth="1.9" />
        <path d="M6.2 8v8" strokeWidth="2" />
        <rect x="6.6" y="9.3" width="9.6" height="5.4" rx="0.8" />
        <rect x="9.6" y="10.4" width="6.1" height="3.2" fill="currentColor" fillOpacity="0.6" stroke="none" />
        <path d="M9.2 9.3v1.3M11.2 9.3v1.3M13.2 9.3v1.3" strokeWidth="1.1" />
        <path d="M16.2 10.6h1.9v2.8h-1.9" />
        <path d="M18.1 12h4.6" strokeWidth="1.3" />
      </g>
    </svg>
  );
}

/** A Jet inhaler (the Fallout one: a canister with a button on top, standing in an L-shaped body with the mouthpiece pointing out to the side), drawn like the stimpak. */
export function InhalerIcon({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="rm-item-icon">
      <path d="M9.6 4.6V3h3.8v1.6" strokeWidth="1.5" />
      <rect x="8" y="4.6" width="7" height="9.4" rx="1.2" />
      <rect x="9.3" y="6.3" width="4.4" height="5.2" fill="currentColor" fillOpacity="0.6" stroke="none" />
      <path d="M8 14h8.4a1.8 1.8 0 0 1 1.8 1.8v1.6a1.8 1.8 0 0 1-1.8 1.8H9.2A2.6 2.6 0 0 1 6.6 16.6V14.2" />
      <path d="M18.2 16.6h3" strokeWidth="1.4" />
      <path d="M21.6 14.4l.9-.9M21.8 18.8l.9.9" strokeWidth="1.1" />
    </svg>
  );
}
