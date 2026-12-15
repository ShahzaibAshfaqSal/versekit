const hues: Record<string, number> = {
  Dreamy: 0, Happy: 65, Sad: -45, Romantic: 38, Energetic: 100, Calm: -90,
};

export default function RecordSleeve({ mood }: { mood: string }) {
  return (
    <div className="album" aria-hidden="true" style={{ filter: `hue-rotate(${hues[mood]}deg)` }}>
      <div className="vinyl" />
      <svg className="cover" viewBox="0 0 240 240">
        <defs>
          <linearGradient id="dusk" x2="0" y2="1">
            <stop stopColor="#7460dc" />
            <stop offset=".48" stopColor="#dfacf3" />
            <stop offset=".73" stopColor="#ffbe97" />
            <stop offset="1" stopColor="#8c6fea" />
          </linearGradient>
          <filter id="paper">
            <feTurbulence baseFrequency=".64" numOctaves="3" stitchTiles="stitch" />
          </filter>
        </defs>
        <path fill="url(#dusk)" d="M0 0h240v240H0z" />
        <circle cx="134" cy="108" r="43" fill="#ffe3ae" />
        <g fill="#fff6db">
          <path d="M43 35q0 10 8 10-8 0-8 10 0-10-8-10 8 0 8-10M190 57q0 6 5 6-5 0-5 6 0-6-5-6 5 0 5-6" />
          <circle cx="72" cy="69" r="1.5" />
          <circle cx="169" cy="32" r="1.5" />
          <circle cx="98" cy="28" r="1" />
          <circle cx="28" cy="87" r="1" />
        </g>
        <path
          fill="none" stroke="#4d3679" strokeWidth="1.6" strokeLinecap="round"
          d="M60 86q5-1 8 3 2-6 8-7m-1-7q4 0 6 3 2-4 6-5m-5 18q4 0 6 3 2-4 6-5"
        />
        <path fill="#ad79cb" d="M0 111 40 92l43 25 19-7 32 17 30-17 10 2 42-28 24 12v59H0z" />
        <path fill="#7151ae" d="M0 96q57 25 74 41l23-7 30 12 27-1 37-24 13 1 36-19v57H0z" />
        <path fill="#4d3689" d="M0 112q16 1 50 25l54 19H0zm240 9-44 15-22 14-31 6h97z" />
        <path fill="#ffdfaa" d="M101 159h68l-36 3 22 3-47 3 18-4zm12 14h45l-30 4zm17 8h16l-18 4z" />
        <path fill="#352461" d="M0 144q56 31 115 49l-45 11L0 208zm240 7q-27 22-107 39l107 27z" />
        <path fill="#21183f" d="M0 149l5-20 6 20-3-1 6 15-4-2 8 18 8-25 7 19-3-1 7 15 6-12 9 22 11-7 9 16-72-10zm172 48 5-15 6 10 8-24 7 15 7-20 4 12 9-28 8 23 8-38 6 18v43z" />
        <path fill="#21183f" d="M0 166q48 35 91 40 94-11 149-39v73H0z" />
        <path fill="none" stroke="#fff1d8" strokeWidth="1.6" d="M16 216h25m3 0h6m-34 5h34M211 219v-7m4 7v-13m4 13v-10m4 10v-5" />
        <path filter="url(#paper)" opacity=".29" d="M0 0h240v240H0z" />
      </svg>
    </div>
  );
}
