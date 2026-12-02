// The crest, taken apart and rebuilt as toys:
// the gold square becomes a letter block, the shield becomes an open book,
// and the crest's three white strokes become its pages.

export default function HeroArt() {
  return (
    <svg viewBox="0 0 480 440" role="img" aria-labelledby="hero-art-title">
      <title id="hero-art-title">
        The Premavic crest reimagined as a letter block and an open book
      </title>

      {/* soft halo */}
      <circle cx="250" cy="220" r="200" fill="#4a4aa6" />

      {/* shield / book */}
      <g transform="translate(150 96)">
        <path
          d="M0 0 H230 V150 C230 240 170 290 115 300 C60 290 0 240 0 150 Z"
          fill="#2f2f80"
        />
        <path
          d="M14 14 H216 V150 C216 228 164 272 115 284 C66 272 14 228 14 150 Z"
          fill="#ffffff"
          opacity="0.06"
        />
        {/* the crest's three strokes, now pages */}
        <g fill="#ffffff">
          <path d="M70 120 L98 120 L148 262 L124 270 Z" />
          <path d="M108 120 L134 120 L176 236 L154 248 Z" />
          <path d="M144 120 L168 120 L198 202 L180 216 Z" />
        </g>
      </g>

      {/* gold letter block */}
      <g transform="translate(70 58) rotate(-8 75 75)">
        <rect width="150" height="150" rx="14" fill="#ffc62b" />
        <rect x="10" y="10" width="130" height="130" rx="8" fill="none" stroke="#1e1e5a" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" opacity="0.35" />
        <text
          x="75"
          y="106"
          textAnchor="middle"
          fontFamily="var(--display)"
          fontWeight="700"
          fontSize="92"
          fill="#1e1e5a"
        >
          Aa
        </text>
      </g>

      {/* orange ball */}
      <circle cx="404" cy="342" r="34" fill="#f2690d" />
      <path d="M378 322 Q404 352 432 330" fill="none" stroke="#1e1e5a" strokeWidth="4" strokeLinecap="round" opacity="0.4" />

      {/* small counting beads */}
      <g fill="#ffc62b">
        <circle cx="62" cy="300" r="10" />
        <circle cx="90" cy="300" r="10" />
        <circle cx="118" cy="300" r="10" />
      </g>
      <line x1="44" y1="300" x2="136" y2="300" stroke="#ffc62b" strokeWidth="3" opacity="0.5" />
    </svg>
  );
}
