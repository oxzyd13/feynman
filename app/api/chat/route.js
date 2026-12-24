import { SYSTEM_PROMPT, REPORT_PROMPT } from '@/lib/prompt';
import { tanyaGemini, kontenKeParts } from '@/lib/gemini';

// mode: "chat" (sesi belajar) | "report" (laporan akhir, JSON)
export async function POST(req) {
  const { key, mode, topik, contents } = await req.json();
  if (!key) return Response.json({ error: 'Missing API key' }, { status: 400 });
  if (!Array.isArray(contents) || contents.length === 0)
    return Response.json({ error: 'Empty conversation' }, { status: 400 });

  try {
    if (mode === 'report') {
      const transkrip = contents
        .map((c) => `${c.role === 'murid' ? 'STUDENT' : 'TEACHER (user)'}: ${c.text}`)
        .join('\n\n');
      const hasil = await tanyaGemini(key, [
        { role: 'user', parts: [{ text: `${REPORT_PROMPT}\n\n=== TRANSCRIPT ===\n\n${transkrip}` }] },
      ]);
      const bersih = hasil.replace(/```json|```/g, '').trim();
      const json = JSON.parse(bersih.slice(bersih.indexOf('{'), bersih.lastIndexOf('}') + 1));
      return Response.json({ report: json });
    }

    const parts = kontenKeParts(contents);
    // system prompt disuntik sebagai bagian pertama dari giliran user pertama
    parts[0].parts[0].text = `${SYSTEM_PROMPT}\n\n[Topic context: the user is teaching: ${topik}]\n\n${parts[0].parts[0].text}`;

    const teks = await tanyaGemini(key, parts);
    const selesai = teks.includes('[SESSION_COMPLETE]');
    return Response.json({
      balasan: teks.replace('[SESSION_COMPLETE]', '').trim(),
      selesai,
    });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
