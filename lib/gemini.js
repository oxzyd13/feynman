// Panggil Gemini (generateContent). Kunci API dikirim dari client (disimpan di localStorage user).
// Retry singkat saat model overload (429/500/503), lalu turun ke model cadangan.
const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
const JEDA_MS = 1200;

const URL = (key, model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;

async function sekali(key, model, parts) {
  const r = await fetch(URL(key, model), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: parts }),
    // batas keras 45 detik per request biar gak hang selamanya
    signal: AbortSignal.timeout(45000),
  });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    let pesan = `Gemini error ${r.status}`;
    try {
      pesan = JSON.parse(body)?.error?.message || pesan;
    } catch {}
    const e = new Error(pesan);
    e.status = r.status;
    throw e;
  }
  const j = await r.json();
  const teks = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!teks) throw new Error('Empty response from Gemini');
  return teks;
}

const SEGERA_COBA = (status) => status === 429 || status === 500 || status === 502 || status === 503;

export async function tanyaGemini(key, parts) {
  let pesanTerakhir = 'Gemini unavailable';
  for (const model of MODELS) {
    for (let coba = 0; coba < 2; coba++) {
      try {
        return await sekali(key, model, parts);
      } catch (e) {
        pesanTerakhir = e.message;
        // salah model (404) → langsung pindah model; overload → tunggu lalu coba lagi
        if (e.status === 404 || e.status === 400) break;
        if (SEGERA_COBA(e.status) && coba === 0) {
          await new Promise((r) => setTimeout(r, JEDA_MS));
          continue;
        }
        break;
      }
    }
  }
  throw new Error(pesanTerakhir);
}

export function kontenKeParts(contents) {
  return contents.map((c) => ({
    role: c.role === 'murid' ? 'model' : 'user',
    parts: [{ text: c.text }],
  }));
}
