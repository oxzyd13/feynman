// Murid gambar kapur. mood: curious | thinking | listening | happy
const MUKA = {
  curious: { alisKiri: 'M62 78 q12 -10 24 -3', alisKanan: 'M116 80 q12 0 24 2', mulut: 'M88 134 q13 -6 27 1' },
  thinking: { alisKiri: 'M62 76 q12 -4 24 0', alisKanan: 'M116 70 q12 -8 24 -1', mulut: 'M90 134 q14 2 24 -5' },
  listening: { alisKiri: 'M62 74 q12 -6 24 0', alisKanan: 'M116 74 q12 -6 24 0', mulut: 'M93 130 q9 14 18 0 q-9 -5 -18 0' },
  happy: { alisKiri: 'M62 72 q12 -9 24 -1', alisKanan: 'M116 71 q12 -8 24 1', mulut: 'M80 124 q22 30 44 0 z' },
};

export default function Murid({ mood = 'curious' }) {
  const m = MUKA[mood] || MUKA.curious;
  const mikir = mood === 'thinking';
  return (
    <svg className={`murid-svg ${mood}`} viewBox="0 0 200 200" role="img" aria-label={`Your student looks ${mood}`}>
      <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M100 30 C148 28 172 62 170 104 C169 148 140 176 101 175 C60 176 32 148 31 106 C29 64 54 32 100 30 Z" />
        <path d="M40 72 C52 30 88 16 118 24 C140 26 160 46 166 72 C140 66 128 52 122 42 C104 62 74 72 40 72" />
        <path d="M106 24 q4 -18 22 -18" />
        <path d={m.alisKiri} />
        <path d={m.alisKanan} />
        <circle cx="76" cy="100" r="17" />
        <circle cx="128" cy="100" r="17" />
        <path d="M93 98 q9 -6 18 0" />
        <path d={m.mulut} />
      </g>
      <g className="mata" fill="currentColor">
        <circle cx={mikir ? 81 : 76} cy={mikir ? 94 : 101} r="5" />
        <circle cx={mikir ? 133 : 128} cy={mikir ? 94 : 101} r="5" />
      </g>
      {mood === 'curious' && <text x="170" y="42" className="tanya">?</text>}
    </svg>
  );
}
