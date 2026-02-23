# AI Interview Backend

Proxy server that calls the Gemini API. The frontend talks to this backend instead of Gemini directly, so the API key stays server-side.

## Setup

1. Copy `.env.example` to `.env`.
2. Set `GEMINI_API_KEY` in `.env` to your Gemini API key.
3. `npm install`
4. `npm run dev` (runs on port 4000 by default, or set `PORT` in `.env`)

## API

- `POST /api/generate-questions` — body: `{ role, count, difficulty, topics, includeCoding }` → returns array of questions.
- `POST /api/feedback` — body: `{ question, userAnswer }` → returns `{ feedback: string }`.
- `POST /api/overall-review` — body: `{ questions, answers }` → returns overall feedback object.
