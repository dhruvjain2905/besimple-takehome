-- Human override + audit trail for AI evaluations
-- Each override preserves the original AI verdict and records the human decision.

create table if not exists evaluation_overrides (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references evaluations(id) on delete cascade,
  original_verdict text not null check (original_verdict in ('pass', 'fail', 'inconclusive')),
  override_verdict text not null check (override_verdict in ('pass', 'fail', 'inconclusive')),
  reason text not null,
  overridden_by text not null default 'human',
  created_at timestamptz not null default now(),
  unique (evaluation_id)
);

create index if not exists idx_overrides_evaluation on evaluation_overrides(evaluation_id);
create index if not exists idx_overrides_verdict on evaluation_overrides(override_verdict);

alter table evaluation_overrides enable row level security;
create policy "Allow all on evaluation_overrides" on evaluation_overrides for all using (true) with check (true);
