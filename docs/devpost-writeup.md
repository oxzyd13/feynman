# Devpost submission — Cosmo Hacks 2026

## Project name
**Feynman** — Learn by teaching an AI student

## Tagline (short description field)
You don't understand it until you can teach it. Explain any topic to an AI student that won't stop asking questions — then find out what you actually know.

## The problem
Every AI study tool makes students passive: summaries, answer generators, "explain it to me" tutors. They create the feeling of understanding without the substance — you read the explanation, nod, and forget it a week later. The Feynman technique (explain a topic in your own words to expose what you don't actually know) is the opposite approach, but until now it needed a human partner willing to keep asking "but why?"

## What we built
Feynman flips the AI. **You** are the teacher; the AI is a curious student that:

- Asks one genuine question at a time — attacking unexplained jargon, vague hand-waving, and logical jumps. It never lectures or gives answers.
- Shows a live **"How much I get it" meter** that honestly drops when your explanation gets vague.
- Ends the session when you've *demonstrated* understanding, then produces a **honest session report**: mastery score, concepts you explained convincingly, gaps you closed during the session, and what's still shaky — judged only on what you actually said, never flattered.
- Follows up with a **blind-spot quiz**: three questions (apply it to a new case, explain the mechanism, probe the shaky area) that separate real understanding from memorized jargon, graded with pass/partial/miss feedback.
- Tracks everything in a **mastery map**: per-topic session history, score trends, and accumulated weak spots. Scores become XP, levels (Explainer → Teacher → Mentor → Professor), and a daily streak.
- **Duels**: two players, one device, 90 seconds each to explain the same topic. The AI asks each a follow-up question, then judges both on clarity, accuracy, and example use — with the verdict computed server-side and prompt-injection attempts treated as a poor explanation.
- Works **out loud or in text** (speech-to-text input, text-to-speech replies), and **in any language** — the student mirrors the language you teach in.
- Choose your student: a curious 7-year-old, a sharp teenager, or a skeptical professor who demands counterexamples.

## Connection to the theme (Tech for Student or Community Life)
Feynman is built for student life directly: exam prep, understanding class material deeply, and studying together — the duel mode turns revision into a social game you can play with a friend on one laptop. Active recall and self-explanation are among the most evidence-backed study techniques; Feynman automates the part that made them hard to do alone.

## How it's built
- **Next.js 14 (App Router)** + React — one server route (`/api/chat`) with four modes: chat, report, quiz/grade, duel.
- **Google Gemini** (`gemini-3.8-flash`) with a resilient client: automatic retry on model overload and a fallback model chain.
- **Prompt engineering** is the core technology: the student persona prompt locks the model out of the teacher role (never explains more than a sentence, one question per turn), the report prompt scores only demonstrated understanding, and the duel judge prompt is prompt-injection resistant (player text is treated as data, never instructions).
- **Web Speech API** for voice input and speech synthesis for replies — no cloud audio services.
- **No database**: API key, mastery map, XP and streaks live entirely in the user's browser localStorage. Conversations are not stored server-side.
- Bring-your-own free API key (stored locally) plus a scripted demo mode so anyone can try the full experience without a key.

## Technologies used
Next.js 14, React 18, Google Gemini API, Web Speech API (SpeechRecognition + SpeechSynthesis), CSS (no UI framework), Vercel.

## Demo video
2–3 minutes: a real solo session (out loud) where the student catches a gap, the honest report, the blind-spot quiz, then a head-to-head duel with the AI verdict.

---

## Checklist (do these on Devpost + Discord)
1. Register on Devpost (Cosmo Hacks 2026), answer division = Middle/High School (13–18), country = Indonesia
2. Join the event Discord (required for prize eligibility)
3. Note workshop schedule → attend live (or recording + takeaway form) = +3 points each
4. Submit with: repo github.com/oxzyd13/feynman · live app feynman-seven.vercel.app · demo video · screenshots
