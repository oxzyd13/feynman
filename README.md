# Feynman

![Feynman home screen](docs/screenshot-home.png)

You don't truly understand a topic until you can teach it.

Feynman flips the tutor: **you explain a topic in your own words, and an AI student asks the questions.** It never lectures or gives answers — it stays genuinely confused by jargon you can't unpack, vague hand-waving, and logical jumps, one question at a time, until your explanation is airtight. When you've demonstrated solid understanding, the session ends with a **report**: a mastery score, the concepts you explained convincingly, the gaps you closed during the session, and what's still shaky.

Sessions are tracked in a **mastery map** — per topic, per session, so you can watch your understanding climb (or find out it didn't).

## How it works

- **The student persona** (`lib/prompt.js`): a strict prompt keeps the model in the student role — one short reaction, exactly one question per turn, never more than a sentence of explanation, in the user's language. Ending the session requires the model to judge demonstrated understanding, not topic coverage.
- **Session report** (`app/api/chat/route.js`): the full transcript is scored against a rubric that only credits what the student actually demonstrated — honesty over flattery.
- **Gemini integration** (`lib/gemini.js`): the API key is the user's own (free tier), stored in their browser's localStorage and never persisted server-side. Conversation state lives in the browser.

## Stack

Next.js 14 (App Router), React, Gemini API (`gemini-3.8-flash`), no database — all user state is local.

## Run locally

```bash
npm install
npm run build
npm start        # http://localhost:3100
```

Get a free API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), paste it on the start screen, pick a topic, and start teaching.

---

Built for **Cosmo Hacks 2026** — Tech for Student or Community Life.
