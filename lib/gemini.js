// Panggil Gemini (generateContent). Kunci API dikirim dari client (disimpan di localStorage user).
const MODEL = 'gemini-3.8-flash';
const URL = (key) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`;

export async function tanyaGemini(key, parts) {
  const r = await fetch(URL(key), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: parts }),
  });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    let pesan = `Gemini error ${r.status}`;
    try {
      pesan = JSON.parse(body)?.error?.message || pesan;
    } catch {}
    throw new Error(pesan);
  }
  const j = await r.json();
  const teks = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!teks) throw new Error('Empty response from Gemini');
  return teks;
}

export function kontenKeParts(contents) {
  return contents.map((c) => ({
    role: c.role === 'murid' ? 'model' : 'user',
    parts: [{ text: c.text }],
  }));
}
