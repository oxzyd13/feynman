// Mode demo: balasan ditulis manual, TANPA panggilan AI. Buat juri yang gak punya API key.
export const TOPIK_DEMO = 'Why the sky is blue';

export const JAWABAN_DEMO = [
  'Sunlight looks white, but it is a mix of all colours. When it hits the air, blue gets scattered around the most.',
  'Scattering means the tiny air molecules catch the light and send it off in new directions. Blue has short waves, so this happens to it far more than to red.',
  'At sunset the light crosses much more air. The blue gets scattered away before it reaches you, so what is left looks orange and red.',
];

const BALASAN = [
  { balasan: "Ooh, so white light is secretly a bunch of colours? But what does 'scattered' actually mean?", clarity: 35 },
  { balasan: 'Ahh, like a ball bouncing off in random directions! So why are sunsets red, if blue is the one that scatters?', clarity: 65 },
  { balasan: 'Ohhh. The blue gets used up on the long trip and the red survives. I get it now!', clarity: 88, selesai: true },
];

export function panggilDemo({ mode, contents, extra }) {
  let hasil;
  if (mode === 'chat') {
    const n = contents.filter((c) => c.role === 'guru').length;
    hasil =
      n === 1
        ? { balasan: 'Okay, I am ready! So why is the sky blue? Explain it like I have never heard of light.', clarity: 5 }
        : BALASAN[Math.min(n - 2, BALASAN.length - 1)];
  } else if (mode === 'report') {
    hasil = {
      report: {
        topic: TOPIK_DEMO,
        mastery: 82,
        strong: ['Sunlight is a mix of colours', 'Shorter wavelengths scatter more'],
        closed: ['Explained what scattering means', 'Connected the idea to sunsets'],
        remaining: ['Why the sky is not violet'],
        next_step: 'Find out how human eyes respond to violet compared with blue.',
      },
    };
  } else if (mode === 'quiz') {
    hasil = {
      quiz: [
        'Why is the sky black on the Moon?',
        'Why does short wavelength light scatter more in air?',
        'Violet has an even shorter wavelength. Why does the sky not look violet?',
      ],
    };
  } else {
    hasil = {
      grading: {
        results: extra.map((e) => ({
          question: e.question,
          verdict: 'partial',
          feedback: 'Demo mode does not read your answer. With an API key you get real grading here.',
        })),
        overall: 'This is a sample result.',
      },
    };
  }
  return new Promise((ok) => setTimeout(() => ok(hasil), 700));
}
