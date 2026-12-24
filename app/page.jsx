'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { simpanSesi, semuaTopik, hapusTopik } from '@/lib/riwayat';
import { tambahXP, catatHari, status as statusGamifikasi } from '@/lib/gamifikasi';

const KUNCI_KEY = 'feynman.apikey';
const KUNCI_SUARA = 'feynman.suara';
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
  const akhirRef = useRef(null);
  const recogRef = useRef(null);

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

    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, mode: 'chat', topik, contents: baru }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setIsi((s) => [...s, { role: 'murid', text: j.balasan }]);
        ucapkan(j.balasan);
        if (j.selesai) mintaLaporan([...baru, { role: 'murid', text: j.balasan }]);
      })
      .catch((e) => setErr(e.message))
      .finally(() => setSibuk(false));
  }

  function mintaLaporan(transkrip) {
    setSibuk(true);
    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, mode: 'report', topik, contents: transkrip }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setLaporan(j.report);
        simpanSesi({ topic: topik, ...j.report });
        tambahXP(j.report.mastery || 0);
        catatHari();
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
    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, mode: 'quiz', topik, contents: isi }),
    })
      .then((r) => r.json())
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
    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key,
        mode: 'grade',
        topik,
        contents: isi,
        extra: quiz.soal.map((s, i) => ({ question: s, answer: quiz.jawaban[i] || '' })),
      }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setQuiz((q) => ({ ...q, grading: j.grading }));
        const bonus = j.grading.results.reduce(
          (a, r) => a + (r.verdict === 'pass' ? 10 : r.verdict === 'partial' ? 5 : 0),
          0
        );
        tambahXP(bonus);
        muatRiwayat();
      })
      .catch((e) => setErr('Grading failed: ' + e.message))
      .finally(() => setSibuk(false));
  }

  function mulai() {
    if (!topik.trim() || !key.trim()) return;
    setErr(null);
    const pembuka = `I want to teach you about: ${topik}. Ask me to explain it in my own words.`;
    setIsi([{ role: 'guru', text: pembuka }]);
    setSibuk(true);
    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, mode: 'chat', topik, contents: [{ role: 'guru', text: pembuka }] }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setIsi((s) => [...s, { role: 'murid', text: j.balasan }]);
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
    setTopik(prefill);
    setErr(null);
    muatRiwayat();
  }

  // ====== MULAI: kunci API + topik + mastery map ======
  if (tahap === 'mulai') {
    return (
      <div className="wrap">
        <h1>Feynman</h1>
        <p className="sub">
          You don't truly understand a topic until you can teach it. Explain yours — out loud or in
          text — to a curious student that won't stop asking questions.
        </p>

        {stat && stat.xp > 0 && (
          <div className="statbar">
            <span className="lvl">{stat.level}</span>
            <span>{stat.xp} XP{stat.levelBerikut && ` · ${stat.keBerikut} to ${stat.levelBerikut.nama}`}</span>
            <span className="streak">🔥 {stat.totalHari} day{stat.totalHari > 1 ? 's' : ''}</span>
          </div>
        )}

        <div className="start">
          <div>
            <label htmlFor="kunci">Gemini API key (free — stays in your browser)</label>
            <div className="tulis" style={{ marginTop: 6 }}>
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
              <button onClick={simpanKey} disabled={!key.trim() || keyTersimpan}>
                {keyTersimpan ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="topik">What are you teaching today?</label>
            <input
              id="topik"
              value={topik}
              onChange={(e) => setTopik(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && mulai()}
              placeholder="e.g. How vaccines work"
            />
            <div style={{ marginTop: 10 }}>
              {CONTOH.map((c) => (
                <span key={c} style={{ marginRight: 8 }}>
                  <button className="ghost" style={{ fontSize: '0.8rem', padding: '4px 10px' }} onClick={() => setTopik(c)}>
                    {c}
                  </button>
                </span>
              ))}
            </div>
          </div>

          <button onClick={mulai} disabled={!topik.trim() || !key.trim() || sibuk}>
            {sibuk ? 'Waking up your student…' : 'Start teaching'}
          </button>
        </div>

        {riwayat.length > 0 && (
          <div className="riwayat">
            <h3 className="bagian">Mastery map — topics you have taught</h3>
            {riwayat.map((t) => (
              <div className="rkartu" key={t.topic}>
                <div className="rkepala">
                  <strong>{t.topic}</strong>
                  <span className="rskor">
                    {t.terakhir.mastery}
                    {t.tren !== null && (
                      <span className={t.tren >= 0 ? 'naik' : 'turun'}>
                        {' '}
                        {t.tren >= 0 ? '▲' : '▼'} {Math.abs(t.tren)}
                      </span>
                    )}
                    <span className="rhitung"> · {t.sesi.length} session{t.sesi.length > 1 ? 's' : ''}</span>
                  </span>
                </div>
                {t.terakhir.remaining?.length > 0 && (
                  <p className="rlemah">Still shaky: {t.terakhir.remaining.join('; ')}</p>
                )}
                <div className="raksi">
                  <button className="ghost" style={{ fontSize: '0.8rem', padding: '4px 12px' }} onClick={() => ulang(t.topic)}>
                    Teach again
                  </button>
                  <button
                    className="ghost"
                    style={{ fontSize: '0.8rem', padding: '4px 12px' }}
                    onClick={() => {
                      hapusTopik(t.topic);
                      muatRiwayat();
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {err && <div className="err">{err}</div>}

        <footer>
          Get a free key at aistudio.google.com/apikey. Conversations are sent to Google's Gemini
          API and are not stored by this app.
        </footer>
      </div>
    );
  }

  // ====== SELESAI: laporan + quiz ======
  if (tahap === 'selesai' && laporan) {
    const warna = laporan.mastery >= 70 ? 'var(--accent)' : laporan.mastery >= 40 ? 'var(--amber)' : '#b45309';
    return (
      <div className="wrap">
        <div className="laporan">
          <h2>Session report</h2>
          <p className="sub" style={{ marginBottom: 18 }}>
            What you actually demonstrated while teaching <strong>{laporan.topic}</strong>.
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
            <span className="skor" style={{ color: warna }}>{laporan.mastery}</span>
            <span style={{ color: 'var(--muted)' }}>/ 100 demonstrated understanding</span>
          </div>

          {stat && (
            <p className="statbar" style={{ marginTop: 10 }}>
              <span className="lvl">{stat.level}</span>
              <span>{stat.xp} XP{stat.levelBerikut && ` · ${stat.keBerikut} to ${stat.levelBerikut.nama}`}</span>
              <span className="streak">🔥 {stat.totalHari} day streak</span>
            </p>
          )}

          <h3 className="bagian">Solid</h3>
          <ul>{laporan.strong?.map((s, i) => <li key={i}>{s}</li>)}</ul>

          {laporan.closed?.length > 0 && (
            <>
              <h3 className="bagian">Gaps you closed this session</h3>
              <ul>{laporan.closed.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </>
          )}

          {laporan.remaining?.length > 0 && (
            <>
              <h3 className="bagian">Still shaky</h3>
              <ul>{laporan.remaining.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </>
          )}

          {laporan.next_step && (
            <>
              <h3 className="bagian">Next step</h3>
              <p style={{ marginTop: 4 }}>{laporan.next_step}</p>
            </>
          )}

          {/* ===== Blind-spot quiz ===== */}
          {!quiz && (
            <div className="quiz-offer">
              <h3 className="bagian">Blind spots</h3>
              <p style={{ marginTop: 4 }}>
                Explaining well is not the same as understanding. Take a 3-question check and find
                out which is which — worth up to 30 bonus XP.
              </p>
              <button onClick={mulaiQuiz} disabled={sibuk}>Test my understanding</button>
            </div>
          )}

          {quiz && !quiz.soal && <p className="status">writing your quiz…</p>}

          {quiz?.soal && !quiz.grading && (
            <div className="quiz">
              <h3 className="bagian">Check-understanding quiz</h3>
              {quiz.soal.map((s, i) => (
                <div key={i} className="qsoal">
                  <p><strong>{i + 1}.</strong> {s}</p>
                  <textarea
                    value={quiz.jawaban[i] || ''}
                    onChange={(e) => jawabQuiz(i, e.target.value)}
                    placeholder="Answer in your own words…"
                    aria-label={`Answer to question ${i + 1}`}
                  />
                </div>
              ))}
              <button onClick={kirimQuiz} disabled={sibuk || quiz.jawaban.filter(Boolean).length < quiz.soal.length}>
                Submit answers
              </button>
            </div>
          )}

          {quiz?.grading && (
            <div className="quiz">
              <h3 className="bagian">Quiz results</h3>
              {quiz.grading.results.map((r, i) => (
                <div key={i} className={`qhasil ${r.verdict}`}>
                  <span className="qverdict">{r.verdict === 'pass' ? '✓ pass' : r.verdict === 'partial' ? '~ partial' : '✗ miss'}</span>
                  <p>{r.feedback}</p>
                </div>
              ))}
              <p style={{ marginTop: 10 }}>{quiz.grading.overall}</p>
            </div>
          )}

          <div style={{ marginTop: 26, display: 'flex', gap: 10 }}>
            <button onClick={ulang}>Teach another topic</button>
            <button className="ghost" onClick={() => ulang(laporan.topic)}>Teach this again</button>
          </div>
        </div>
      </div>
    );
  }

  // ====== SESI: chat ======
  return (
    <div className="wrap">
      <div className="topik-bar">
        <span className="t">Teaching: {topik}</span>
        <button
          className="ghost"
          style={{ fontSize: '0.75rem', padding: '4px 10px', marginLeft: 'auto' }}
          onClick={toggleSuara}
          aria-pressed={suaraAktif}
        >
          {suaraAktif ? '🔊 voice on' : '🔇 voice off'}
        </button>
        <button className="ghost" style={{ fontSize: '0.75rem', padding: '4px 10px' }} onClick={ulang}>
          End session
        </button>
      </div>

      <div className="chat">
        {isi.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            {m.text}
          </div>
        ))}
        {sibuk && <div className="status">your student is thinking…</div>}
        <div ref={akhirRef} />
      </div>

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
          placeholder="Explain it in your own words…"
          aria-label="Your explanation"
        />
        <div className="kolom-kirim">
          <button
            className={rekam ? 'rekam' : 'ghost'}
            onClick={mulaiRekam}
            title="Speak your explanation"
            aria-pressed={rekam}
          >
            {rekam ? '■ stop' : '🎙 talk'}
          </button>
          <button onClick={() => kirim()} disabled={!draf.trim() || sibuk}>
            Send
          </button>
        </div>
      </div>

      {rekam && <p className="status">listening… speak freely, it transcribes as you go.</p>}
      {err && <div className="err">{err}</div>}
    </div>
  );
}
