-- AI Judge schema
-- Run this in the Supabase SQL editor to set up your database.

-- Queues (derived from uploaded data)
create table if not exists queues (
  id text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

-- Submissions
create table if not exists submissions (
  id text primary key,
  queue_id text not null references queues(id) on delete cascade,
  labeling_task_id text not null,
  submitted_at timestamptz not null,
  raw_json jsonb not null,
  created_at timestamptz not null default now()
);

-- Questions (one per submission × question template)
create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  template_id text not null,
  submission_id text not null references submissions(id) on delete cascade,
  rev int not null default 1,
  question_type text not null,
  question_text text not null,
  unique (submission_id, template_id)
);

-- Answers
create table if not exists answers (
  id uuid primary key default gen_random_uuid(),
  submission_id text not null references submissions(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  template_id text not null,
  raw_data jsonb not null,
  created_at timestamptz not null default now()
);

-- AI Judges
create table if not exists judges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  system_prompt text not null,
  model text not null,
  provider text not null check (provider in ('openai', 'anthropic', 'gemini')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Judge assignments: which judges evaluate which question templates in a queue
create table if not exists judge_assignments (
  id uuid primary key default gen_random_uuid(),
  queue_id text not null references queues(id) on delete cascade,
  template_id text not null,
  judge_id uuid not null references judges(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (queue_id, template_id, judge_id)
);

-- Evaluation runs (one per "Run AI Judges" click)
create table if not exists evaluation_runs (
  id uuid primary key default gen_random_uuid(),
  queue_id text not null references queues(id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  total_planned int not null default 0,
  total_completed int not null default 0,
  total_failed int not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Individual evaluation results
create table if not exists evaluations (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references evaluation_runs(id) on delete cascade,
  submission_id text not null references submissions(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  template_id text not null,
  judge_id uuid not null references judges(id) on delete cascade,
  verdict text check (verdict in ('pass', 'fail', 'inconclusive')),
  reasoning text,
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  unique (run_id, submission_id, template_id, judge_id)
);

-- Indexes for common query patterns
create index if not exists idx_submissions_queue on submissions(queue_id);
create index if not exists idx_questions_submission on questions(submission_id);
create index if not exists idx_questions_template on questions(template_id);
create index if not exists idx_answers_submission on answers(submission_id);
create index if not exists idx_judge_assignments_queue on judge_assignments(queue_id);
create index if not exists idx_evaluations_run on evaluations(run_id);
create index if not exists idx_evaluations_verdict on evaluations(verdict);
create index if not exists idx_evaluations_judge on evaluations(judge_id);
create index if not exists idx_evaluations_template on evaluations(template_id);

-- Disable RLS for simplicity (single-user app)
alter table queues enable row level security;
alter table submissions enable row level security;
alter table questions enable row level security;
alter table answers enable row level security;
alter table judges enable row level security;
alter table judge_assignments enable row level security;
alter table evaluation_runs enable row level security;
alter table evaluations enable row level security;

-- Allow all operations via service role and anon key
create policy "Allow all on queues" on queues for all using (true) with check (true);
create policy "Allow all on submissions" on submissions for all using (true) with check (true);
create policy "Allow all on questions" on questions for all using (true) with check (true);
create policy "Allow all on answers" on answers for all using (true) with check (true);
create policy "Allow all on judges" on judges for all using (true) with check (true);
create policy "Allow all on judge_assignments" on judge_assignments for all using (true) with check (true);
create policy "Allow all on evaluation_runs" on evaluation_runs for all using (true) with check (true);
create policy "Allow all on evaluations" on evaluations for all using (true) with check (true);
