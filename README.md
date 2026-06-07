# PromptDiff

A full-stack web app for comparing AI model outputs side by side. Enter a prompt, select two or more models, and run them in parallel. Results appear in a responsive grid with latency, token counts, an auto quality score (1–10), diff highlighting, and cost estimates.

## Why PromptDiff?

When choosing between models for a task, reading outputs one at a time is slow and subjective. PromptDiff runs the same prompt against multiple models simultaneously, surfaces measurable differences (latency, tokens, cost), and uses a fast evaluator model to score each response so you can spot a winner quickly.

---

## Features

| Feature | Description |
|--------|-------------|
| **Parallel execution** | All selected models run concurrently via `Promise.allSettled`; one failure does not block others |
| **Per-card loading** | Each result card shows a skeleton immediately while its model is running |
| **Auto quality score** | Claude Haiku 4.5 scores each output 1–10 with a one-sentence reason |
| **Winner badge** | Highest-scoring card gets a badge once all scores are in |
| **Diff highlight** | When exactly 2 models are selected, unique sentences are highlighted in yellow |
| **Cost estimator** | Estimated USD cost per run based on token usage and a hardcoded pricing table |
| **Prompt history** | Last 10 prompts saved in `localStorage`; click to re-run |
| **Export** | Download full run results as JSON |
| **Dark mode** | Toggle with preference persisted in `localStorage` |
| **Keyboard shortcut** | `Cmd+Enter` / `Ctrl+Enter` to run |

### Supported models

| Model ID | Display name | Provider |
|----------|--------------|----------|
| `claude-haiku-4-5-20251001` | Haiku 4.5 | Anthropic |
| `claude-sonnet-4-20250514` | Sonnet 4 | Anthropic |
| `claude-opus-4-20250514` | Opus 4 | Anthropic |
| `gpt-4o` | GPT-4o | OpenAI |
| `gpt-4o-mini` | GPT-4o mini | OpenAI |

Minimum **2 models** must be selected to run a diff.

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite 6, TypeScript |
| Styling | Tailwind CSS 3 (dark mode via `class`) |
| State | `useState` / `useReducer` (no external state library) |
| Backend | Node.js, Express 4 |
| AI SDKs | `@anthropic-ai/sdk`, `openai` |
| Storage | `localStorage` (prompt history only) |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser (React)                       │
│  ┌──────────┐  ┌─────────────┐  ┌────────────────────────┐ │
│  │ App.tsx  │→ │usePromptDiff│→ │ Components (ResultCard…) │ │
│  └──────────┘  └──────┬──────┘  └────────────────────────┘ │
│                         │ fetch /api/*                         │
└─────────────────────────┼───────────────────────────────────┘
                          │ Vite proxy (dev)
┌─────────────────────────┼───────────────────────────────────┐
│                   Express Backend                            │
│  ┌──────────────────────┴──────────────────────┐            │
│  │              routes/run.ts                     │            │
│  │  POST /api/run   → Promise.allSettled        │            │
│  │  POST /api/score → Haiku evaluator            │            │
│  └──────────┬────────────────────┬──────────────┘            │
│             │                    │                            │
│     ┌───────▼───────┐    ┌──────▼──────┐                     │
│     │ Anthropic SDK │    │  OpenAI SDK │                     │
│     └───────────────┘    └─────────────┘                     │
└─────────────────────────────────────────────────────────────┘
```

### Request flow

```
User clicks "Run Diff"
        │
        ▼
usePromptDiff.runDiff(prompt)
        │
        ├── POST /api/run  { prompt, models[] }
        │         │
        │         └── Backend calls each model in parallel
        │             Returns { results: [{ modelId, text, latency, tokens, error? }] }
        │
        └── For each successful result (parallel):
                  POST /api/score  { prompt, output }
                        │
                        └── Haiku returns { score, reason }
        │
        ▼
UI updates cards: output → score bar animates → winner badge
```

API keys live only on the backend. The frontend never sees or stores provider keys.

---

## Setup

### Prerequisites

- **Node.js 18+**
- **Anthropic API key** — required for Claude models and auto-scoring
- **OpenAI API key** — required for GPT models

You can run with only one provider if you deselect models from the other (e.g. GPT-only if Anthropic credits are exhausted).

### Install

```bash
npm run install:all
```

This installs dependencies for the root workspace, backend, and frontend.

### Environment

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```env
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
PORT=3001
```

> **Security:** `backend/.env` is gitignored. Never commit API keys.

Env is loaded via `backend/loadEnv.ts` before route modules initialize SDK clients.

### Run (development)

```bash
npm run dev
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:3001 |
| Health check | http://localhost:3001/api/health |

The Vite dev server proxies `/api/*` to the backend on port 3001.

### Build (production)

```bash
npm run build
```

- Frontend output: `frontend/dist/`
- Backend output: `backend/dist/` (run with `npm start --prefix backend`)

---

## API reference

### `GET /api/health`

Returns `{ "status": "ok" }`.

### `POST /api/run`

Run a prompt against multiple models in parallel.

**Request**

```json
{
  "prompt": "Explain recursion in one paragraph.",
  "models": ["claude-haiku-4-5-20251001", "gpt-4o"]
}
```

**Response**

```json
{
  "results": [
    {
      "modelId": "claude-haiku-4-5-20251001",
      "text": "...",
      "latency": 1234.5,
      "inputTokens": 12,
      "outputTokens": 89
    },
    {
      "modelId": "gpt-4o",
      "text": "",
      "latency": 500,
      "inputTokens": 0,
      "outputTokens": 0,
      "error": "Your credit balance is too low..."
    }
  ]
}
```

- `latency` is in milliseconds (`performance.now()` delta).
- Per-model errors are returned in `error`; other models still succeed.

### `POST /api/score`

Score an output using Claude Haiku 4.5.

**Request**

```json
{
  "prompt": "Explain recursion in one paragraph.",
  "output": "Recursion is when a function calls itself..."
}
```

**Response**

```json
{
  "score": 8,
  "reason": "Clear and concise explanation with a good example."
}
```

Score is clamped to 1–10. Requires a valid Anthropic API key with credits.

---

## Project structure

```
promptdiff/
├── package.json              # Root scripts (dev, build, install:all)
├── backend/
│   ├── index.ts              # Express app entry
│   ├── loadEnv.ts            # Loads .env before SDK init
│   ├── routes/
│   │   └── run.ts            # POST /api/run, POST /api/score
│   ├── utils/
│   │   └── formatApiError.ts # Parses SDK errors into readable messages
│   ├── .env.example
│   └── .env                  # Local keys (gitignored)
├── frontend/
│   ├── src/
│   │   ├── App.tsx           # Layout, dark mode, keyboard shortcuts
│   │   ├── main.tsx
│   │   ├── types.ts          # Models, pricing, shared types
│   │   ├── index.css         # Tailwind directives
│   │   ├── components/
│   │   │   ├── ModelChip.tsx
│   │   │   ├── ResultCard.tsx
│   │   │   ├── ScoreBar.tsx
│   │   │   ├── PromptHistory.tsx
│   │   │   ├── ExportButton.tsx
│   │   │   └── Toast.tsx
│   │   ├── hooks/
│   │   │   └── usePromptDiff.ts
│   │   └── utils/
│   │       └── diffHighlight.ts
│   └── vite.config.ts        # Dev proxy → :3001
└── README.md
```

---

## Adding new models

1. **Frontend** — add to `AVAILABLE_MODELS` in `frontend/src/types.ts`:

   ```ts
   { id: 'model-id', label: 'Display Name', provider: 'anthropic' | 'openai' }
   ```

2. **Pricing** — add an entry to `PRICING` in the same file (USD per 1M input/output tokens).

3. **Backend** — no code changes if the model ID starts with `claude-` (Anthropic) or is a valid OpenAI model name. Provider routing is automatic in `routes/run.ts`.

---

## Cost estimation

Costs are estimated client-side using token counts from the API and the table in `frontend/src/types.ts`:

| Model | Input ($/1M tokens) | Output ($/1M tokens) |
|-------|---------------------|----------------------|
| Haiku 4.5 | $0.80 | $4.00 |
| Sonnet 4 | $3.00 | $15.00 |
| Opus 4 | $15.00 | $75.00 |
| GPT-4o | $2.50 | $10.00 |
| GPT-4o mini | $0.15 | $0.60 |

Scoring calls (Haiku) are not included in the displayed estimate. Update the table when provider pricing changes.

---

## Troubleshooting

### Backend crashes on startup with `OPENAI_API_KEY environment variable is missing`

Ensure `backend/.env` exists and keys are set. Env must load before SDK clients initialize — handled by `loadEnv.ts`. Restart with `npm run dev`.

### Anthropic models fail with "credit balance is too low"

Your Anthropic account needs credits at [console.anthropic.com/settings/billing](https://console.anthropic.com/settings/billing). Scoring also uses Anthropic (Haiku), so scores will be unavailable until credits are added. **Workaround:** deselect Anthropic models and run GPT-only.

### `ECONNREFUSED` on `/api/run`

The backend is not running or crashed. Check the terminal for errors and confirm http://localhost:3001/api/health returns `{"status":"ok"}`.

### Raw JSON in error cards

Should not happen after `formatApiError.ts` — if it does, file an issue with the full error payload.

### Scores stuck loading

Usually means `/api/score` failed (often Anthropic billing). The card shows "Score unavailable" when scoring errors are caught.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run install:all` | Install root, backend, and frontend deps |
| `npm run dev` | Start backend + frontend concurrently |
| `npm run dev:backend` | Backend only (tsx watch, port 3001) |
| `npm run dev:frontend` | Frontend only (Vite, port 5173) |
| `npm run build` | Build frontend and compile backend TypeScript |

---

## Test plan

Use this checklist when validating changes or before opening a PR:

- [ ] `npm run install:all` completes without errors
- [ ] `npm run dev` starts both servers; `/api/health` returns OK
- [ ] Enter a prompt, select ≥2 models, click **Run Diff** — cards show loading then output
- [ ] Failed model shows error in its card only; other cards still succeed
- [ ] Score bars animate in after scoring; winner badge appears when all scores ready
- [ ] Select exactly 2 models — diff highlight marks unique sentences
- [ ] Prompt history saves and re-runs on click
- [ ] **Export JSON** downloads a valid file
- [ ] Dark mode toggle persists on reload
- [ ] `Cmd+Enter` / `Ctrl+Enter` triggers run
- [ ] Estimated cost displays after scores complete

---

## License

Private project — add a license if open-sourcing.
