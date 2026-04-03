# AI Judge — Automated Answer Evaluation

A web application for automatically evaluating annotation submissions using configurable AI judges. Built for the Besimple AI take-home challenge.

## Time Spent

~4 hours

## Tech Stack

- **Frontend:** React 19, Next.js 16 (App Router), Tailwind CSS v4
- **Backend:** Next.js API Routes (server-side)
- **Database:** Supabase (PostgreSQL)
- **LLM Providers:** OpenAI, Anthropic, Google Gemini
- **Charts:** Recharts

## Setup

### 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open the SQL Editor and run `supabase/migrations/001_schema.sql`.
3. Then run `supabase/migrations/002_overrides.sql` (for human override feature).
4. Copy your project URL, anon key, and service role key.

### 2. Configure environment variables

```bash
cp .env.local.example .env.local
```

Fill in:
- `NEXT_PUBLIC_SUPABASE_URL` — your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — your anon (public) key
- `SUPABASE_SERVICE_ROLE_KEY` — your service role key (server-side only)
- At least one LLM API key: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`

### 3. Install and run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Usage Flow

1. **Upload** — Drop a JSON file on the home page to import submissions into queues.
2. **Create Judges** — Go to `/judges` to define AI judges with names, rubrics, provider/model selection.
3. **Assign Judges** — Click a queue, then use the checkbox matrix to assign judges to question templates. Auto-saves.
4. **Run Evaluations** — Click "Run AI Judges". Progress updates live via polling. Failed evals (e.g. quota errors) are recorded gracefully.
5. **View Results** — `/results` dashboard with multi-select filters, inter-rater reliability, human overrides, and drill-down modals.

## Features Beyond Requirements

### Inter-Rater Reliability (Judge Calibration)
When 2+ judges evaluate the same answer, the dashboard computes agreement rates and displays a visual NxN heatmap matrix. This is the core quality metric annotation companies sell to clients. Disagreements are listed with per-judge reasoning and can be resolved via human overrides.

### Human Override + Audit Trail
Any AI verdict can be overridden by a human with a reason. The system tracks: original verdict, override verdict, reason, and timestamp. Override rate per judge is surfaced — high override rate signals the judge's prompt needs tuning. All overrides appear in an audit trail table.

### Business-Focused Dashboard
- Annotator spotlight (best/worst performer identification)
- Question difficulty ranking (hardest-first, with difficulty badges)
- Judge performance with stacked pass/fail/inconclusive bars
- Failed judges warning banner (shows judges that errored out, not silently hidden)
- All filters are multi-select (any combination of queues, judges, questions, verdicts)
- Click any evaluation row for a full detail modal

## Architecture Decisions & Trade-offs

### Next.js API Routes 
Having these Next.js API routes allows us to make sure that our API keys are never exposed to the frontend, and Next.js also generally allows for easy deployment and sharing. 

### PostgreSQL (Supabase) 
The results page requires multi-column filtering (judge x question x verdict x queue) and aggregate stats. Postgres handles this with indexes, and allows us to create tables easily. 

### Fire-and-forget background processing
The evaluation run endpoint right now returns a `runId` immediately and processes LLM calls in the background. The client polls every 1.5s. This avoids HTTP timeouts on long-running batches. Trade-off: if the server restarts mid-run, evaluations are lost. Production fix: a proper job queue of some sort

### 30-second timeout on all LLM calls
Each provider has `AbortSignal.timeout(30000)`. A hanging LLM call fails gracefully and is recorded as a failed evaluation rather than blocking the entire batch.

### What I'd add with more time
- **Prompt versioning**: Track rubric versions per judge, compare verdict distributions across versions. Annotation companies iterate rubrics constantly.
- **Prompt guardrails**: Prepend an immutable system instruction to prevent abuse (using judge rubrics to proxy arbitrary LLM requests). Currently the output format constraint (`{verdict, reasoning}`) partially mitigates this.
- **Batch upload optimization**: Current upload processes submissions sequentially. Should batch-insert for large files. Also process AI evaluations in parallel. 
- **Webhook/SSE for run progress**: Replace polling with server-sent events for real-time updates.

## Project Structure

```
src/
  app/
    page.tsx                         # Upload + queue list
    judges/page.tsx                  # Judge CRUD
    queues/[queueId]/page.tsx        # Queue detail + assignments + run
    results/page.tsx                 # Dashboard with filters, charts, overrides
    api/
      upload/route.ts                # JSON upload + ingestion
      queues/                        # Queue listing + detail
      judges/                        # Judge CRUD
      judge-assignments/             # Assignment management
      evaluations/route.ts           # Filtered results + overrides join
      evaluations/run/               # Trigger evaluation run
      evaluations/runs/[runId]/      # Poll run status
      evaluations/overrides/         # Human override CRUD
      evaluations/calibration/       # Inter-rater reliability computation
      providers/route.ts             # Available LLM providers
  components/
    Navigation.tsx                   # Top nav bar
    Modal.tsx                        # Reusable modal
    VerdictChart.tsx                 # Pie chart (Recharts)
    CalibrationMatrix.tsx            # Agreement heatmap + disagreement list
    OverrideModal.tsx                # Override creation form
    OverrideRateChart.tsx            # Per-judge override rate bars
    EvaluationDetailModal.tsx        # Evaluation drill-down modal
  lib/
    supabase.ts                      # Client factory (server + browser)
    types.ts                         # All TypeScript types
    database.types.ts                # Supabase table type definitions
    llm/
      index.ts                       # Provider factory
      types.ts                       # LLM interfaces
      utils.ts                       # Prompt builder + response parser
      providers/
        openai.ts                    # OpenAI (30s timeout)
        anthropic.ts                 # Anthropic (30s timeout)
        gemini.ts                    # Gemini (30s timeout)
supabase/
  migrations/
    001_schema.sql                   # Core schema (8 tables)
    002_overrides.sql                # Human override table
```
