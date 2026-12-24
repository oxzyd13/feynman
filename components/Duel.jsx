'use client';

import { useState, useEffect } from 'react';
import Murid from '@/components/Murid';

const DETIK = 90;
const DEMO_JAWAB = [
  ['Air molecules scatter sunlight, and blue scatters the most.', 'Blue has a shorter wavelength, so tiny molecules throw it around far more. Like small pebbles disturbing short ripples more than big waves.'],
  ['It is because of Rayleigh scattering.', 'Rayleigh scattering is just the scattering that happens in the atmosphere.'],
];
const DEMO_TANYA = [
  'Ooh! But why does blue scatter more than red?',
  "Wait, what does 'Rayleigh scattering' actually mean?",
];
const DEMO_VONIS = {
  players: [
    { clarity: 8, accuracy: 8, example: 7, comment: 'Plain words, a cause, and a picture to hold on to.' },
    { clarity: 4, accuracy: 6, example: 1, comment: 'Named the effect but never explained it.' },
  ],
  winner: 1,
  reason: 'Player 1 explained why. Player 2 gave the idea a name and stopped there.',
};
const total = (p) => p.clarity + p.accuracy + p.example;

export default function Duel({ topik, demo, panggil, keluar }) {
  const [nama, setNama] = useState(['Player 1', 'Player 2']);
  const [giliran, setGiliran] = useState(0);
  const [fase, setFase] = useState('nama'); // nama | oper | jelas | jawab | vonis
  const [teks, setTeks] = useState('');
  const [hasil, setHasil] = useState([]); // {explanation, question, answer}
  const [sisa, setSisa] = useState(DETIK);
  const [sibuk, setSibuk] = useState(false);
  const [err, setErr] = useState(null);
  const [vonis, setVonis] = useState(null);

  const menulis = fase === 'jelas' || fase === 'jawab';

  useEffect(() => {
    if (!menulis || sibuk || sisa <= 0) return;
    const t = setTimeout(() => setSisa((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [menulis, sibuk, sisa]);

  function buka(faseBaru, isiDemo = '') {
    setTeks(demo ? isiDemo : '');
    setSisa(DETIK);
    setErr(null);
    setFase(faseBaru);
  }

  async function minta(isiBody) {
    const j = await panggil(isiBody);
    if (j.error) throw new Error(j.error);
    return j;
  }

  async function nilai(semua) {
    setFase('vonis');
    setErr(null);
    setSibuk(true);
    try {
      if (demo) setVonis(DEMO_VONIS);
      else {
        const j = await minta({
          mode: 'duel',
          topik,
          contents: [{ role: 'guru', text: topik }],
          extra: semua.map((h, i) => ({ player: i + 1, ...h })),
        });
        setVonis(j.verdict);
      }
    } catch (e) {
      setErr(e.message);
    }
    setSibuk(false);
  }

  async function kirim() {
    const isiTeks = teks.trim() || '(no answer)';
    if (fase === 'jelas') {
      setSibuk(true);
      setErr(null);
      try {
        const question = demo
          ? DEMO_TANYA[giliran]
          : (await minta({ mode: 'chat', topik, contents: [{ role: 'guru', text: isiTeks }] })).balasan;
        setHasil((h) => [...h.slice(0, giliran), { explanation: isiTeks, question }]);
        buka('jawab', DEMO_JAWAB[giliran][1]);
      } catch (e) {
        setErr(e.message);
      }
      setSibuk(false);
      return;
    }
    const semua = [...hasil];
    semua[giliran] = { ...semua[giliran], answer: isiTeks };
    setHasil(semua);
    if (giliran === 0) {
      setGiliran(1);
      setFase('oper');
    } else nilai(semua);
  }

  function rematch() {
    setGiliran(0);
    setHasil([]);
    setVonis(null);
    setFase('oper');
  }

  return (
    <main className="duel">
      <div className="duel-kepala">
        <h1>{topik}</h1>
        <button className="polos" onClick={keluar}>Quit duel</button>
      </div>
      {demo && <p className="tanda-demo">Scripted demo, no AI. The verdict is a sample.</p>}

      {fase === 'nama' && (
        <section className="kertas">
          <h2>Who is dueling?</h2>
          <p>Same topic, one device. 90 seconds to explain, 90 more to answer the follow-up.</p>
          {[0, 1].map((i) => (
            <div key={i} className="qsoal">
              <label htmlFor={`n${i}`}>Player {i + 1}</label>
              <input
                id={`n${i}`}
                maxLength={16}
                value={nama[i]}
                onChange={(e) => setNama((n) => n.map((v, x) => (x === i ? e.target.value : v)))}
              />
            </div>
          ))}
          <button className="utama" onClick={() => setFase('oper')} disabled={!nama[0].trim() || !nama[1].trim()}>
            Start duel
          </button>
        </section>
      )}

      {fase === 'oper' && (
        <section className="oper">
          <Murid mood="listening" />
          <h2>{nama[giliran]}, your turn</h2>
          <p>{giliran === 0 ? nama[1] : nama[0]}, no peeking.</p>
          <button className="utama" onClick={() => buka('jelas', DEMO_JAWAB[giliran][0])}>I'm ready</button>
        </section>
      )}

      {menulis && (
        <section className="kertas">
          <div className="duel-kepala">
            <h2>{nama[giliran]}</h2>
            <span className={`timer${sisa <= 15 ? ' genting' : ''}`} role="timer">{sisa}s</span>
          </div>
          {fase === 'jawab' && <p className="tanya-murid">{hasil[giliran].question}</p>}
          <textarea
            autoFocus
            value={teks}
            readOnly={sisa <= 0 || sibuk}
            onChange={(e) => setTeks(e.target.value)}
            placeholder={fase === 'jelas' ? 'Explain the topic in your own words…' : 'Answer your student…'}
            aria-label={fase === 'jelas' ? 'Your explanation' : 'Your answer'}
          />
          {sisa <= 0 && <p>Time's up. Send what you have.</p>}
          <button className="utama" onClick={kirim} disabled={sibuk || (!teks.trim() && sisa > 0)}>
            {sibuk ? 'Your student is thinking…' : 'Send'}
          </button>
          {err && <div className="err" role="alert">{err}</div>}
        </section>
      )}

      {fase === 'vonis' && (
        <section aria-live="polite">
          {sibuk && (
            <div className="oper">
              <Murid mood="thinking" />
              <h2>Judging…</h2>
              <p className="kecil">Reading both explanations and scoring them — this can take up to half a minute.</p>
            </div>
          )}
          {err && (
            <div className="err" role="alert">
              {err} <button className="garis" onClick={() => nilai(hasil)}>Try again</button>
            </div>
          )}
          {vonis && (
            <>
              <div className="oper">
                <Murid mood="happy" />
                <h2 className="juara">{vonis.winner === 0 ? "It's a tie!" : `${nama[vonis.winner - 1]} wins!`}</h2>
                <p>{vonis.reason}</p>
              </div>
              <div className="hasil">
                {vonis.players.map((p, i) => (
                  <section key={i} className={`kolom${vonis.winner === i + 1 ? '' : ' ditutup'}`}>
                    <h2>{nama[i]}: {total(p)}/30</h2>
                    <p>Clarity {p.clarity}, accuracy {p.accuracy}, example {p.example}</p>
                    <p>{p.comment}</p>
                    <details>
                      <summary>What they said</summary>
                      <p>{hasil[i].explanation}</p>
                      <p><em>{hasil[i].question}</em></p>
                      <p>{hasil[i].answer}</p>
                    </details>
                  </section>
                ))}
              </div>
              <div className="baris aksi">
                <button className="utama" onClick={rematch}>Rematch</button>
                <button className="garis" onClick={keluar}>New topic</button>
              </div>
            </>
          )}
        </section>
      )}
    </main>
  );
}
