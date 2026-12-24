import { SYSTEM_PROMPT, REPORT_PROMPT, QUIZ_PROMPT, GRADE_PROMPT, KARAKTER, CLARITY_RULE, DUEL_PROMPT } from '@/lib/prompt';
import { tanyaGemini, kontenKeParts } from '@/lib/gemini';

function parseJson(teks) {
  const bersih = teks.replace(/```json|```/g, '').trim();
  return JSON.parse(bersih.slice(bersih.indexOf('{'), bersih.lastIndexOf('}') + 1));
}

function transkrip(contents) {
  return contents
    .map((c) => `${c.role === 'murid' ? 'STUDENT' : 'TEACHER (user)'}: ${c.text}`)
    .join('\n\n');
}

// mode: "chat" (sesi belajar) | "report" (laporan) | "quiz" (3 soal) | "grade" (nilai jawaban)
export async function POST(req) {
  const { key, mode, topik, contents, extra, karakter } = await req.json();
  if (!key) return Response.json({ error: 'Missing API key' }, { status: 400 });
  if (!Array.isArray(contents) || contents.length === 0)
    return Response.json({ error: 'Empty conversation' }, { status: 400 });

  try {
    if (mode === 'report') {
      const hasil = await tanyaGemini(key, [
        { role: 'user', parts: [{ text: `${REPORT_PROMPT}\n\n=== TRANSCRIPT ===\n\n${transkrip(contents)}` }] },
      ]);
      return Response.json({ report: parseJson(hasil) });
    }

    if (mode === 'quiz') {
      const hasil = await tanyaGemini(key, [
        { role: 'user', parts: [{ text: `${QUIZ_PROMPT}\n\n=== TRANSCRIPT ===\n\n${transkrip(contents)}` }] },
      ]);
      return Response.json({ quiz: parseJson(hasil).questions });
    }

    if (mode === 'grade') {
      const hasil = await tanyaGemini(key, [
        {
          role: 'user',
          parts: [
            {
              text: `${GRADE_PROMPT}\n\n=== TRANSCRIPT (for context) ===\n\n${transkrip(contents)}\n\n=== QUIZ ANSWERS ===\n\n${JSON.stringify(extra)}`,
            },
          ],
        },
      ]);
      return Response.json({ grading: parseJson(hasil) });
    }

    if (mode === 'duel') {
      const hasil = await tanyaGemini(key, [
        { role: 'user', parts: [{ text: `${DUEL_PROMPT}\n\nTopic: ${topik}\n\n${JSON.stringify(extra)}` }] },
      ]);
      const v = parseJson(hasil);
      const angka = (n) => Math.max(0, Math.min(10, Math.round(Number(n) || 0)));
      const players = [0, 1].map((i) => {
        const p = v.players?.[i] || {};
        return { clarity: angka(p.clarity), accuracy: angka(p.accuracy), example: angka(p.example), comment: String(p.comment || '') };
      });
      // pemenang dihitung di sini biar selalu cocok dengan skornya
      const [a, b] = players.map((p) => p.clarity + p.accuracy + p.example);
      return Response.json({ verdict: { players, winner: a === b ? 0 : a > b ? 1 : 2, reason: String(v.reason || '') } });
    }

    // mode "chat"
    const parts = kontenKeParts(contents);
    // system prompt disuntik sebagai bagian pertama dari giliran user pertama
    parts[0].parts[0].text = `${SYSTEM_PROMPT}\n\n${KARAKTER[karakter] || ''}\n\n${CLARITY_RULE}\n\n[Topic context: the user is teaching: ${topik}]\n\n${parts[0].parts[0].text}`;

    const teks = await tanyaGemini(key, parts);
    const selesai = teks.includes('[SESSION_COMPLETE]');
    const skor = teks.match(/\[CLARITY:\s*(\d{1,3})\]/i);
    return Response.json({
      balasan: teks.replace('[SESSION_COMPLETE]', '').replace(/\[CLARITY:[^\]]*\]/gi, '').trim(),
      clarity: skor ? Math.min(100, Number(skor[1])) : null,
      selesai,
    });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
