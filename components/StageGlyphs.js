// Small glyphs for the three stages, built from crest shapes.
// Kindergarten: a round block. Nursery: a softened square. Primary: the shield.

export function KinderGlyph() {
  return (
    <svg className="stage-glyph" viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <circle cx="28" cy="28" r="26" fill="#1e1e5a" />
      <circle cx="20" cy="24" r="4" fill="#ffc62b" />
      <circle cx="36" cy="24" r="4" fill="#ffc62b" />
      <path d="M18 35 Q28 44 38 35" fill="none" stroke="#ffc62b" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function NurseryGlyph() {
  return (
    <svg className="stage-glyph" viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="52" height="52" rx="14" fill="#3f3f95" />
      <text x="28" y="38" textAnchor="middle" fontFamily="var(--display)" fontWeight="700" fontSize="26" fill="#ffc62b">
        abc
      </text>
    </svg>
  );
}

export function PrimaryGlyph() {
  return (
    <svg className="stage-glyph" viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <path d="M4 2 H52 V28 C52 44 40 52 28 54 C16 52 4 44 4 28 Z" fill="#ffc62b" />
      <g fill="#1e1e5a">
        <path d="M16 18 L22 18 L32 46 L27 48 Z" />
        <path d="M25 18 L30 18 L39 40 L35 43 Z" />
        <path d="M33 18 L38 18 L44 32 L41 35 Z" />
      </g>
    </svg>
  );
}
