'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { simpanSesi, semuaTopik, hapusTopik } from '@/lib/riwayat';
import { panggilDemo, TOPIK_DEMO, JAWABAN_DEMO } from '@/lib/demo';
import { unduhKartu } from '@/lib/kartu';
import Duel from '@/components/Duel';
import Murid from '@/components/Murid';
import { tambahXP, catatHari, status as statusGamifikasi } from '@/lib/gamifikasi';

const KUNCI_KEY = 'feynman.apikey';
const KUNCI_SUARA = 'feynman.suara';
const PILIHAN_MURID = [
  ['kid', 'Curious 7-year-old'],
  ['teen', 'Sharp teenager'],
  ['skeptic', 'Skeptical professor'],
];
const CONTOH = ['Why the sky is blue', 'How Wi-Fi works', 'Supply and demand', 'Photosynthesis'];

export default function Halaman() {
  const [key, setKey] = useState('');
  const [keyTersimpan, setKeyTersimpan] = useState(false);
  const [topik, setTopik] = useState('');
  const [tahap, setTahap] = useState('mulai'); // mulai | sesi | selesai
  const [isi, setIsi] = useState([]); // {role: 'murid'|'guru', text}
  const [draf, setDraf] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [err, setErr] = useState(null);
  const [laporan, setLaporan] = useState(null);
  const [riwayat, setRiwayat] = useState([]);
  const [stat, setStat] = useState(null); // XP / level / streak
  const [suaraAktif, setSuaraAktif] = useState(false); // TTS
  const [rekam, setRekam] = useState(false); // mic
  const [quiz, setQuiz] = useState(null); // {soal, jawaban, grading}
  const [karakter, setKarakter] = useState('teen');
  const [demo, setDemo] = useState(false);
  const [paham, setPaham] = useState(0); // meteran pemahaman murid
  const akhirRef = useRef(null);
  const recogRef = useRef(null);

  function panggil(isiBody, pakaiDemo = demo) {
    if (pakaiDemo) return panggilDemo(isiBody);
    return fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...isiBody, karakter }),
    }).then((r) => r.json());
  }

  function muatRiwayat() {
    setRiwayat(semuaTopik());
    setStat(statusGamifikasi());
  }

  useEffect(() => {
    const k = localStorage.getItem(KUNCI_KEY);
    if (k) {
      setKey(k);
      setKeyTersimpan(true);
    }
    setSuaraAktif(localStorage.getItem(KUNCI_SUARA) === '1');
    muatRiwayat();
  }, []);

  useEffect(() => {
    akhirRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [isi, sibuk]);

  // ====== TTS: bacakan balasan murid ======
  function ucapkan(teks) {
    if (!suaraAktif || typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(teks);
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
  }

  function toggleSuara() {
    const baru = !suaraAktif;
    setSuaraAktif(baru);
    localStorage.setItem(KUNCI_SUARA, baru ? '1' : '0');
    if (!baru && typeof window !== 'undefined') window.speechSynthesis?.cancel();
  }

  // ====== Voice input (Web Speech API) ======
  const hentikanRekam = useCallback(() => {
    recogRef.current?.stop();
    setRekam(false);
  }, []);

  function mulaiRekam() {
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      setErr('Voice input is not supported in this browser — try Chrome or Edge, or just type.');
      return;
    }
    if (rekam) return hentikanRekam();
    const r = new SR();
    r.lang = navigator.language || 'en-US';
    r.interimResults = true;
    r.continuous = true;
    const dasar = draf ? draf + ' ' : '';
    let finalTeks = dasar;
    r.onresult = (e) => {
      let interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalTeks += t + ' ';
        else interim = t;
      }
      setDraf((finalTeks + interim).trimStart());
    };
    r.onend = () => setRekam(false);
    r.onerror = () => setRekam(false);
    recogRef.current = r;
    setRekam(true);
    r.start();
  }

  useEffect(() => () => {
    recogRef.current?.stop();
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
  }, []);

  function simpanKey() {
    if (!key.trim()) return;
    localStorage.setItem(KUNCI_KEY, key.trim());
    setKeyTersimpan(true);
    setErr(null);
  }

  function kirim(pesan) {
    const teks = (pesan ?? draf).trim();
    if (!teks || sibuk) return;
    if (rekam) hentikanRekam();
    setDraf('');
    setErr(null);
    setSibuk(true);

    const baru = [...isi, { role: 'guru', text: teks }];
    setIsi(baru);

    panggil({ key, mode: 'chat', topik, contents: baru })
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setIsi((s) => [...s, { role: 'murid', text: j.balasan }]);
        if (typeof j.clarity === 'number') setPaham(j.clarity);
        if (demo) setDraf(JAWABAN_DEMO[baru.filter((m) => m.role === 'guru').length - 1] || '');
        ucapkan(j.balasan);
        if (j.selesai) mintaLaporan([...baru, { role: 'murid', text: j.balasan }]);
      })
      .catch((e) => setErr(e.message))
      .finally(() => setSibuk(false));
  }

  function mintaLaporan(transkrip) {
    setSibuk(true);
    panggil({ key, mode: 'report', topik, contents: transkrip })
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setLaporan(j.report);
        if (!demo) {
          simpanSesi({ topic: topik, ...j.report });
          tambahXP(j.report.mastery || 0);
          catatHari();
        }
        muatRiwayat();
        setTahap('selesai');
      })
      .catch((e) => {
        setTahap('selesai');
        setErr('Session ended, but the report failed: ' + e.message);
      })
      .finally(() => setSibuk(false));
  }

  // ====== Blind-spot quiz ======
  function mulaiQuiz() {
    setQuiz({ soal: null, jawaban: [], grading: null });
    panggil({ key, mode: 'quiz', topik, contents: isi })
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setQuiz((q) => ({ ...q, soal: j.quiz }));
      })
      .catch((e) => setErr('Quiz failed: ' + e.message));
  }

  function jawabQuiz(idx, teks) {
    setQuiz((q) => {
      const jawaban = [...(q.jawaban || [])];
      jawaban[idx] = teks;
      return { ...q, jawaban };
    });
  }

  function kirimQuiz() {
    if (!quiz?.soal) return;
    setSibuk(true);
    panggil({
        key,
        mode: 'grade',
        topik,
        contents: isi,
        extra: quiz.soal.map((s, i) => ({ question: s, answer: quiz.jawaban[i] || '' })),
      })
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setQuiz((q) => ({ ...q, grading: j.grading }));
        const bonus = j.grading.results.reduce(
          (a, r) => a + (r.verdict === 'pass' ? 10 : r.verdict === 'partial' ? 5 : 0),
          0
        );
        if (!demo) tambahXP(bonus);
        muatRiwayat();
      })
      .catch((e) => setErr('Grading failed: ' + e.message))
      .finally(() => setSibuk(false));
  }

  function mulai(pakaiDemo = false) {
    const t = pakaiDemo ? TOPIK_DEMO : topik;
    if (!t.trim() || (!pakaiDemo && !key.trim()) || sibuk) return;
    setDemo(pakaiDemo);
    setPaham(0);
    setTopik(t);
    setErr(null);
    const pembuka = `I want to teach you about: ${t}. Ask me to explain it in my own words.`;
    setIsi([{ role: 'guru', text: pembuka }]);
    setSibuk(true);
    panggil({ key, mode: 'chat', topik: t, contents: [{ role: 'guru', text: pembuka }] }, pakaiDemo)
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setIsi((s) => [...s, { role: 'murid', text: j.balasan }]);
        setPaham(j.clarity || 0);
        if (pakaiDemo) setDraf(JAWABAN_DEMO[0]);
        ucapkan(j.balasan);
        setTahap('sesi');
      })
      .catch((e) => setErr(e.message))
      .finally(() => setSibuk(false));
  }

  function ulang(prefill = '') {
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    setTahap('mulai');
    setIsi([]);
    setLaporan(null);
    setQuiz(null);
    setDemo(false);
    setPaham(0);
    setDraf('');
    setTopik(demo ? '' : prefill);
    setErr(null);
    muatRiwayat();
  }

  const statPil = stat && stat.xp > 0 && (
    <div className="stat">
      <strong>{stat.level}</strong>
      <span>{stat.xp} XP</span>
      <span>🔥 {stat.totalHari} day{stat.totalHari === 1 ? '' : 's'}</span>
      {stat.levelBerikut && (
        <span className="stat-sisa">{stat.keBerikut} XP to {stat.levelBerikut.nama}</span>
      )}
    </div>
  );

  const kepala = (
    <header className="kepala">
      <button className="merek" onClick={() => ulang()}>
        <svg viewBox="0 0 56 20" aria-hidden="true">
          <path d="M2 10 q4 -8 8 0 t8 0 t8 0 t8 0" />
          <path d="M34 10 L52 2 M34 10 L52 18" />
          <circle cx="34" cy="10" r="2.5" />
        </svg>
        Feynman
      </button>
      {statPil}
    </header>
  );

  function mulaiDuel(pakaiDemo) {
    setDemo(pakaiDemo);
    if (pakaiDemo) setTopik(TOPIK_DEMO);
    setErr(null);
    setTahap('duel');
  }

  if (tahap === 'duel') {
    return (
      <div className="layar sempit">
        {kepala}
        <Duel topik={topik} demo={demo} panggil={(b) => panggil({ key, ...b })} keluar={() => ulang()} />
      </div>
    );
  }

  // ====== MULAI: kunci API + topik + mastery map ======
  if (tahap === 'mulai') {
    return (
      <div className="layar">
        {kepala}
        <main className="depan">
          <section className="hero">
            <h1>Think you get it?<br />Teach it to me.</h1>
            <p>
              Explain any topic out loud or in text. Your AI student keeps asking until the gaps in
              your explanation have nowhere to hide.
            </p>
            <div className="hero-murid">
              <Murid mood={sibuk ? 'thinking' : topik.trim() ? 'listening' : 'curious'} />
              <div className="ucap" aria-live="polite">
                {sibuk
                  ? 'Hold on, getting my notebook…'
                  : topik.trim()
                    ? `Ooh, "${topik.trim()}". I know nothing about it. Go!`
                    : 'So… what are we learning today?'}
              </div>
            </div>
          </section>

          <section className="kertas" aria-label="Start a lesson">
            <label htmlFor="topik">What are you teaching today?</label>
            <input
              id="topik"
              className="besar"
              value={topik}
              onChange={(e) => setTopik(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && mulai()}
              placeholder="How vaccines work"
              autoComplete="off"
            />
            <div className="contoh">
              {CONTOH.map((c) => (
                <button key={c} className="chip" aria-pressed={topik === c} onClick={() => setTopik(c)}>
                  {c}
                </button>
              ))}
            </div>

            <fieldset>
              <legend>Who is your student?</legend>
              <div className="contoh">
                {PILIHAN_MURID.map(([id, nama]) => (
                  <button key={id} className="chip" aria-pressed={karakter === id} onClick={() => setKarakter(id)}>
                    {nama}
                  </button>
                ))}
              </div>
            </fieldset>

            <label htmlFor="kunci">Gemini API key</label>
            <div className="baris">
              <input
                id="kunci"
                type="password"
                value={key}
                onChange={(e) => {
                  setKey(e.target.value);
                  setKeyTersimpan(false);
                }}
                placeholder="AIza..."
              />
              <button className="garis" onClick={simpanKey} disabled={!key.trim() || keyTersimpan}>
                {keyTersimpan ? 'Saved ✓' : 'Save'}
              </button>
            </div>
            <p className="kecil">
              Free at{' '}
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                aistudio.google.com/apikey
              </a>
              . Saved only in your browser.
            </p>

            <button className="utama" onClick={() => mulai()} disabled={!topik.trim() || !key.trim() || sibuk}>
              {sibuk ? 'Waking up your student…' : 'Start teaching'}
            </button>
            <button
              className="garis duel-tombol"
              onClick={() => mulaiDuel(false)}
              disabled={!topik.trim() || !key.trim() || sibuk}
            >
              ⚔️ Duel a friend
            </button>
            <p className="demo-baris">
              No key?
              <button className="polos" onClick={() => mulai(true)} disabled={sibuk}>Solo demo</button>
              <button className="polos" onClick={() => mulaiDuel(true)} disabled={sibuk}>Duel demo</button>
            </p>
            {err && <div className="err" role="alert">{err}</div>}
          </section>
        </main>

        {riwayat.length > 0 && (
          <section className="peta">
            <h2>Your mastery map</h2>
            <div className="peta-grid">
              {riwayat.map((t) => (
                <article className="rkartu" key={t.topic}>
                  <div className="rkepala">
                    <Cincin nilai={t.terakhir.mastery} kecil />
                    <div>
                      <h3>{t.topic}</h3>
                      <p>
                        {t.sesi.length} session{t.sesi.length > 1 ? 's' : ''}
                        {t.tren !== null && (
                          <span className={t.tren >= 0 ? 'naik' : 'turun'}>
                            {' '}
                            {t.tren >= 0 ? '▲' : '▼'} {Math.abs(t.tren)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  {t.terakhir.remaining?.length > 0 && (
                    <p className="rlemah">Still shaky: {t.terakhir.remaining.join('; ')}</p>
                  )}
                  <div className="baris">
                    <button className="garis" onClick={() => ulang(t.topic)}>Teach again</button>
                    <button
                      className="polos"
                      onClick={() => {
                        hapusTopik(t.topic);
                        muatRiwayat();
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <footer>Conversations are sent to Google's Gemini API and are not stored by this app.</footer>
      </div>
    );
  }

  // ====== SELESAI: laporan + quiz ======
  if (tahap === 'selesai' && laporan) {
    return (
      <div className="layar sempit">
        {kepala}
        <main>
          <section className="rapor">
            <Cincin nilai={laporan.mastery} />
            <div>
              <h1>
                {laporan.mastery >= 70 ? 'I actually get it now!' : laporan.mastery >= 40 ? 'I kind of get it…' : "I'm still pretty lost."}
              </h1>
              <p>What you demonstrated while teaching <strong>{laporan.topic}</strong>.</p>
            </div>
            <Murid mood={laporan.mastery >= 70 ? 'happy' : laporan.mastery >= 40 ? 'thinking' : 'curious'} />
          </section>

          {demo && <p className="tanda-demo">Sample report from the scripted demo.</p>}

          <div className="hasil">
            {[
              ['solid', 'Solid', laporan.strong],
              ['ditutup', 'Gaps you closed', laporan.closed],
              ['goyah', 'Still shaky', laporan.remaining],
            ].map(([kelas, judul, daftar]) =>
              daftar?.length > 0 ? (
                <section key={kelas} className={`kolom ${kelas}`}>
                  <h2>{judul}</h2>
                  <ul>{daftar.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </section>
              ) : null
            )}
          </div>

          {laporan.next_step && (
            <section className="lanjut">
              <h2>Next step</h2>
              <p>{laporan.next_step}</p>
            </section>
          )}

          {/* ===== Blind-spot quiz ===== */}
          <section className="kertas quiz">
            {!quiz && (
              <>
                <h2>Check your blind spots</h2>
                <p>Explaining well isn't the same as understanding. Three questions, up to 30 bonus XP.</p>
                <button className="utama" onClick={mulaiQuiz} disabled={sibuk}>Test my understanding</button>
              </>
            )}

            {quiz && !quiz.soal && <p className="status">Writing your quiz…</p>}

            {quiz?.soal && !quiz.grading && (
              <>
                {quiz.soal.map((s, i) => (
                  <div key={i} className="qsoal">
                    <label htmlFor={`q${i}`}>{i + 1}. {s}</label>
                    <textarea
                      id={`q${i}`}
                      value={quiz.jawaban[i] || ''}
                      onChange={(e) => jawabQuiz(i, e.target.value)}
                      placeholder="Answer in your own words…"
                    />
                  </div>
                ))}
                <button
                  className="utama"
                  onClick={kirimQuiz}
                  disabled={sibuk || quiz.jawaban.filter(Boolean).length < quiz.soal.length}
                >
                  {sibuk ? 'Grading…' : 'Submit answers'}
                </button>
              </>
            )}

            {quiz?.grading && (
              <>
                <h2>Quiz results</h2>
                {quiz.grading.results.map((r, i) => (
                  <div key={i} className={`qhasil ${r.verdict}`}>
                    <strong>{r.verdict === 'pass' ? '✓ Pass' : r.verdict === 'partial' ? '~ Partial' : '✗ Miss'}</strong>
                    <p>{r.feedback}</p>
                  </div>
                ))}
                <p>{quiz.grading.overall}</p>
              </>
            )}
          </section>

          {err && <div className="err" role="alert">{err}</div>}

          <div className="baris aksi">
            <button className="utama" onClick={() => ulang()}>Teach another topic</button>
            <button className="garis" onClick={() => ulang(laporan.topic)}>Teach this again</button>
            <button className="garis" onClick={() => unduhKartu(laporan, demo)}>Download score card</button>
          </div>
        </main>
      </div>
    );
  }

  // ====== SESI: chat ======
  const jawabanGuru = Math.max(0, isi.filter((m) => m.role === 'guru').length - 1);

  return (
    <div className="layar sesi">
      {kepala}
      <main className="kelas">
        <aside className="samping">
          <Murid mood={sibuk ? 'thinking' : paham >= 80 ? 'happy' : rekam || draf ? 'listening' : 'curious'} />
          <div>
            <h1>{topik}</h1>
            <p>{jawabanGuru} explanation{jawabanGuru === 1 ? '' : 's'} given</p>
          </div>
          <div className="meter">
            <label htmlFor="paham">How much I get it: {paham}%</label>
            <progress id="paham" max="100" value={paham} />
          </div>
          {demo && <p className="tanda-demo">Scripted demo, no AI. Just press Send.</p>}
          <div className="baris">
            <button className="garis" onClick={toggleSuara} aria-pressed={suaraAktif}>
              {suaraAktif ? '🔊 Voice on' : '🔇 Voice off'}
            </button>
            <button className="polos" onClick={() => ulang()}>End session</button>
          </div>
        </aside>

        <section className="papan">
          <div className="chat" aria-live="polite">
            {isi.map((m, i) => (
              <div key={i} className={`bubble ${m.role}`}>
                {m.text}
              </div>
            ))}
            {sibuk && (
              <div className="bubble murid mikir" aria-label="Your student is thinking">
                <i /><i /><i />
              </div>
            )}
            <div ref={akhirRef} />
          </div>

          {err && <div className="err" role="alert">{err}</div>}

          <div className="tulis">
            <textarea
              value={draf}
              onChange={(e) => setDraf(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  kirim();
                }
              }}
              placeholder={rekam ? 'Listening… speak freely' : 'Explain it in your own words…'}
              aria-label="Your explanation"
            />
            <div className="baris">
              <button className={rekam ? 'rekam' : 'garis'} onClick={mulaiRekam} aria-pressed={rekam}>
                {rekam ? '■ Stop' : '🎙 Talk'}
              </button>
              <button className="utama" onClick={() => kirim()} disabled={!draf.trim() || sibuk}>
                Send
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function Cincin({ nilai, kecil = false }) {
  const warna = nilai >= 70 ? 'var(--hijau)' : nilai >= 40 ? 'var(--kuning)' : 'var(--merah)';
  return (
    <div
      className={`cincin${kecil ? ' kecil-c' : ''}`}
      style={{ '--n': nilai, '--c': warna }}
      role="img"
      aria-label={`Mastery ${nilai} out of 100`}
    >
      <span>{nilai}</span>
    </div>
  );
}
