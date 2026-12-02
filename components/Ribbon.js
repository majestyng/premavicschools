// The gold band from beneath the Premavic crest, stretched across the page.
// It draws itself once on load (disabled under prefers-reduced-motion).
// `below` is the colour of the section that follows, so the curve reads as a seam.

export default function Ribbon({ below = "var(--paper)" }) {
  return (
    <svg
      className="ribbon"
      viewBox="0 0 1440 140"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* the next section, rising up in a shallow smile */}
      <path d="M0 40 Q720 175 1440 40 L1440 140 L0 140 Z" fill={below} />
      {/* blue tabs at either end, like the folded ribbon ends on the crest */}
      <path className="ribbon-tab" d="M0 12 L46 12 L46 70 L0 58 Z" />
      <path className="ribbon-tab" d="M1440 12 L1394 12 L1394 70 L1440 58 Z" />
      {/* the gold band itself */}
      <path
        className="ribbon-band"
        d="M0 28 Q720 160 1440 28"
        pathLength="1700"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
