// Gamifikasi: XP, level, streak — semuanya lokal di browser.
// XP per sesi = mastery + bonus quiz (pass=10, partial=5 per soal).
const KUNCI_XP = 'feynman.xp'; // total XP
const KUNCI_HARI = 'feynman.hari'; // daftar tanggal (YYYY-MM-DD) sesi

const LEVEL = [
  { min: 0, nama: 'Explainer' },
  { min: 150, nama: 'Teacher' },
  { min: 400, nama: 'Mentor' },
  { min: 800, nama: 'Professor' },
];

function bacaInt(kunci) {
  try {
    return parseInt(localStorage.getItem(kunci) || '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function tambahXP(nilai) {
  const xp = bacaInt(KUNCI_XP) + Math.max(0, Math.round(nilai));
  localStorage.setItem(KUNCI_XP, String(xp));
  return xp;
}

export function catatHari() {
  let hari = [];
  try {
    hari = JSON.parse(localStorage.getItem(KUNCI_HARI) || '[]');
  } catch {}
  const kini = new Date().toISOString().slice(0, 10);
  if (!hari.includes(kini)) hari.push(kini);
  localStorage.setItem(KUNCI_HARI, JSON.stringify(hari));

  // streak = hari beruntun sampai hari ini (atau kemarin, biar gak reset tengah malam)
  const set = new Set(hari);
  let streak = 0;
  const d = new Date();
  if (!set.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (set.has(d.toISOString().slice(0, 10))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export function status() {
  const xp = bacaInt(KUNCI_XP);
  let level = LEVEL[0];
  for (const l of LEVEL) if (xp >= l.min) level = l;
  const berikut = LEVEL.find((l) => l.min > xp);
  const hari = (() => {
    try {
      return JSON.parse(localStorage.getItem(KUNCI_HARI) || '[]').length;
    } catch {
      return 0;
    }
  })();
  return {
    xp,
    level: level.nama,
    levelBerikut: berikut || null,
    keBerikut: berikut ? berikut.min - xp : 0,
    totalHari: hari,
  };
}
