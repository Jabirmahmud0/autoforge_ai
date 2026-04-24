# AutoForge AI — Product Requirements Document

## Original Problem Statement
Build AutoForge AI — a production-grade **self-improving LLM system / LLMOps platform** described in the uploaded PDF. A closed-loop system that continuously evaluates, learns from, and optimizes its own outputs:

`User Query → LLM Output → Evaluation (LLM-as-judge) → Feedback Storage → Dataset Builder → Optimization Engine → Updated Prompt → Deploy → Repeat`

## User Choices
- **LLM**: Gemini (gemini-2.5-flash) via Emergent Universal Key
- **Stack**: React + FastAPI + MongoDB (env-native)
- **Scope**: Core MVP loop (no fine-tuning)
- **Auth**: None (single-user dev tool)
- **Design**: Main-agent discretion → "Swiss & High-Contrast + Retro-Futurism Terminal" (dark + terminal green `#00FF41` accent, JetBrains Mono, scanlines, grain)

## Personas
- **AI Engineer / LLMOps practitioner** — needs prompt versioning, A/B eval, score visibility
- **ML Engineer** — curates datasets for fine-tuning
- **SaaS Builder** — optimizes product-level prompts at scale

## Architecture
- **Backend**: FastAPI single-file (`backend/server.py`), routes under `/api`
- **LLM layer**: `google-generativeai` → Gemini 1.5 Flash (generation + judge)
- **DB**: MongoDB collections `prompts`, `interactions`, `ab_tests`
- **Frontend**: React 19, React Router, Recharts, Framer Motion, Phosphor icons, custom Tailwind terminal theme

## Core Requirements (static)
1. Accept queries, generate responses with LLM, attach metadata (prompt version, latency, timestamp)
2. Auto-evaluate every response via LLM-as-judge on relevance / accuracy / coherence (0–1)
3. Explicit feedback (👍 / 👎) + implicit (regen count, response length)
4. Prompt version registry with activate / diff / A/B testing
5. Dataset builder: filter high-quality (≥ threshold OR upvoted, exclude down-voted), dedupe, export as JSONL
6. Metrics dashboard: trend line, distribution histogram, prompt comparison bars, dataset growth, feedback ratio
7. System latency < 5s (target); typical 3–5s per generate call on Gemini 2.5 Flash

## Implemented (2026-01)
- **Backend** (`/api`): `/`, `/health`, `/generate`, `/regenerate/{id}`, `/feedback`, `/interactions` (+ filters), `/interactions/{id}`, `/prompts` CRUD + `/activate`, `/ab-test/run`, `/ab-test/history`, `/datasets/preview`, `/datasets/export` (JSONL stream), `/metrics`, `/metrics/trends`, `/metrics/prompt-comparison`
- **Seed prompts** on startup: `v1-baseline` (active), `v2-structured`, `v3-step-by-step`
- **LLM-as-judge** with strict JSON parsing + clipping fallback
- **Frontend pages**: Overview (hero + stats + trend + feedback), Playground (live scores + rationale + thumbs/regen), Interactions (filterable log + expandable rows), Prompts (CRUD + activate + inline scores), A/B Test (head-to-head arena, winning version glows), Dataset (slider + JSONL preview + export), Metrics (5 recharts visualizations)
- **Design**: dark terminal theme, Chivo/IBM Plex/JetBrains Mono, scanline overlays, grain noise, micro-animations (count-up, fade-in, blinking caret)
- **Testing**: 20/20 backend pytest pass, 100% frontend E2E pass (iteration_1)

## Backlog (P1/P2)
- **P1**: Auto prompt evolution (LLM generates a new prompt variant when a version's avg score trends down)
- **P1**: Streaming responses from Gemini
- **P1**: Split `server.py` into routers as codebase grows
- **P2**: Actual LoRA / OpenAI fine-tuning trigger once dataset ≥ N samples
- **P2**: RAGAS integration (faithfulness/context-precision)
- **P2**: Vector DB (Chroma) for context-aware evaluation
- **P2**: User accounts + workspaces
- **P3**: RLHF-lite reward model training
- **P3**: Multi-model routing (auto-select cheapest model matching quality bar)

## Next Action Items
1. User tries the Playground → generates a few queries to populate metrics/dataset
2. User experiments with creating a new prompt version and running an A/B test
3. User exports a JSONL once enough high-score samples accumulate
