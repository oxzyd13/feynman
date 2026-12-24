// Riwayat sesi Feynman — disimpan di localStorage browser user.
const KUNCI = 'feynman.riwayat';

function baca() {
  if (typeof window === 'undefined') return [];
  try {
    const r = JSON.parse(localStorage.getItem(KUNCI) || '[]');
    return Array.isArray(r) ? r : [];
  } catch {
    return [];
  }
}

function tulis(sesi) {
  localStorage.setItem(KUNCI, JSON.stringify(sesi));
}

// simpan hasil satu sesi; topik yang sama digabung jadi satu mapel dengan riwayat
export function simpanSesi({ topic, mastery, strong = [], closed = [], remaining = [], next_step = '' }) {
  const semua = baca();
  const entri = {
    tanggal: new Date().toISOString(),
    mastery,
    strong,
    closed,
    remaining,
    next_step,
  };
  const ada = semua.find((t) => t.topic === topic);
  if (ada) {
    ada.sesi.push(entri);
  } else {
    semua.push({ topic, sesi: [entri] });
  }
  tulis(semua);
}

export function semuaTopik() {
  return baca().map((t) => ({
    topic: t.topic,
    sesi: t.sesi,
    terakhir: t.sesi[t.sesi.length - 1],
    tren: t.sesi.length > 1 ? t.sesi[t.sesi.length - 1].mastery - t.sesi[t.sesi.length - 2].mastery : null,
  }));
}

export function hapusTopik(topic) {
  tulis(baca().filter((t) => t.topic !== topic));
}
