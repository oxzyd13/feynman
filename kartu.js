// Gambar kartu skor 1080x1080 di canvas lalu download sebagai PNG.
function bungkus(ctx, teks, x, y, lebar, tinggi, maks) {
  const baris = [''];
  for (const kata of teks.split(/\s+/)) {
    const coba = `${baris[baris.length - 1]} ${kata}`.trim();
    if (ctx.measureText(coba).width > lebar && baris[baris.length - 1]) baris.push(kata);
    else baris[baris.length - 1] = coba;
  }
  if (baris.length > maks) {
    baris.length = maks;
    baris[maks - 1] += '…';
  }
  baris.forEach((b, i) => ctx.fillText(b, x, y + i * tinggi, lebar));
  return y + baris.length * tinggi;
}

export async function unduhKartu(laporan, demo = false) {
  await document.fonts.load('80px "Gochi Hand"');
  const c = document.createElement('canvas');
  c.width = c.height = 1080;
  const x = c.getContext('2d');
  const tangan = (n) => `${n}px "Gochi Hand", cursive`;
  const biasa = (n) => `${n}px "Figtree Variable", sans-serif`;

  x.fillStyle = '#1d3b33';
  x.fillRect(0, 0, 1080, 1080);
  x.strokeStyle = '#f1f4ec';
  x.lineWidth = 6;
  x.strokeRect(36, 36, 1008, 1008);

  x.fillStyle = '#ffd75e';
  x.font = tangan(56);
  x.fillText(demo ? 'Feynman (demo)' : 'Feynman', 90, 140);
  x.fillStyle = '#f1f4ec';
  x.font = tangan(64);
  let y = bungkus(x, `I taught: ${laporan.topic}`, 90, 250, 900, 76, 3);

  x.fillStyle = '#9be3a8';
  x.font = tangan(220);
  x.fillText(String(laporan.mastery), 90, y + 200);
  const geser = x.measureText(String(laporan.mastery)).width;
  x.fillStyle = '#abc2b8';
  x.font = biasa(34);
  x.fillText('/ 100 understanding', 120 + geser, y + 200);

  y += 300;
  for (const [judul, warna, daftar] of [
    ['Solid', '#9be3a8', laporan.strong],
    ['Still shaky', '#ff9c85', laporan.remaining],
  ]) {
    if (!daftar?.length || y > 900) continue;
    x.fillStyle = warna;
    x.font = tangan(46);
    x.fillText(judul, 90, y);
    x.fillStyle = '#f1f4ec';
    x.font = biasa(32);
    y = bungkus(x, daftar[0], 90, y + 52, 900, 42, 2) + 50;
  }

  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'feynman-score.png';
  a.click();
}
