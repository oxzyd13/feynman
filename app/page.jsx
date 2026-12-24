'use client';

import { useState, useRef, useEffect } from 'react';
import { simpanSesi, semuaTopik, hapusTopik } from '@/lib/riwayat';

const KUNCI_KEY = 'feynman.apikey';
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
  const akhirRef = useRef(null);

  function muatRiwayat() {
    setRiwayat(semuaTopik());
  }

  useEffect(() => {
    const k = localStorage.getItem(KUNCI_KEY);
    if (k) {
      setKey(k);
      setKeyTersimpan(true);
    }
    muatRiwayat();
  }, []);

  useEffect(() => {
    akhirRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [isi, sibuk]);

  function simpanKey() {
    if (!key.trim()) return;
    localStorage.setItem(KUNCI_KEY, key.trim());
    setKeyTersimpan(true);
    setErr(null);
  }

  function kirim(pesan) {
    const teks = (pesan ?? draf).trim();
    if (!teks || sibuk) return;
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
        muatRiwayat();
        setTahap('selesai');
      })
      .catch((e) => {
        // laporan gagal → sesi tetap selesai, tampilkan tanpa laporan
        setTahap('selesai');
        setErr('Session ended, but the report failed: ' + e.message);
      })
      .finally(() => setSibuk(false));
  }

  function mulai() {
    if (!topik.trim() || !key.trim()) return;
    setErr(null);
    setIsi([
      {
        role: 'guru',
        text: `I want to teach you about: ${topik}. Ask me to explain it in my own words.`,
      },
    ]);
    setSibuk(true);
    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key,
        mode: 'chat',
        topik,
        contents: [{ role: 'guru', text: `I want to teach you about: ${topik}. Ask me to explain it in my own words.` }],
      }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setIsi((s) => [...s, { role: 'murid', text: j.balasan }]);
        setTahap('sesi');
      })
      .catch((e) => setErr(e.message))
      .finally(() => setSibuk(false));
  }

  function ulang(prefill = '') {
    setTahap('mulai');
    setIsi([]);
    setLaporan(null);
    setTopik(prefill);
    setErr(null);
    muatRiwayat();
  }

  // ====== MULAI: kunci API + topik ======
  if (tahap === 'mulai') {
    return (
      <div className="wrap">
        <h1>Feynman</h1>
        <p className="sub">
          You don't truly understand a topic until you can teach it. Explain yours to a curious
          student that won't stop asking questions.
        </p>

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

  // ====== SELESAI: laporan ======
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

          <button style={{ marginTop: 26 }} onClick={ulang}>Teach another topic</button>
        </div>
      </div>
    );
  }

  // ====== SESI: chat ======
  return (
    <div className="wrap">
      <div className="topik-bar">
        <span className="t">Teaching: {topik}</span>
        <button className="ghost" style={{ fontSize: '0.75rem', padding: '4px 10px', marginLeft: 'auto' }} onClick={ulang}>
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
        <button onClick={() => kirim()} disabled={!draf.trim() || sibuk}>
          Send
        </button>
      </div>

      {err && <div className="err">{err}</div>}
    </div>
  );
}
