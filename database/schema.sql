-- ============================================================================
-- Interactive India Map Quiz - Supabase PostgreSQL Schema
-- Paste this entire script into the Supabase SQL Editor and run it.
-- ============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. Sessions Table
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_sessions_is_active on public.sessions (is_active);

-- 2. Teams Table
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  assigned_set integer not null check (assigned_set in (1, 2)),
  created_at timestamptz not null default now()
);

create index if not exists idx_teams_assigned_set on public.teams (assigned_set);

-- 3. Questions Table
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  set_number integer not null check (set_number in (1, 2)),
  title text not null,
  question_type text not null check (question_type in ('click', 'draw')),
  marks numeric not null default 10,
  -- target_geometry JSONB format (normalized 0..1000 x 0..1200):
  --   { "type": "circle", "cx": 330, "cy": 290, "r": 28 }
  --   { "type": "polygon", "points": [{"x": 100, "y": 200}, ...] }
  --   { "type": "polyline", "points": [{"x": 100, "y": 200}, ...] }
  target_geometry jsonb not null,
  tolerance numeric not null default 28,
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_set_number on public.questions (set_number);

-- 4. Team Attempts Table
create table if not exists public.team_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  total_score numeric not null default 0,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint uq_team_attempts_session_team unique (session_id, team_id)
);

create index if not exists idx_team_attempts_session on public.team_attempts (session_id);
create index if not exists idx_team_attempts_team on public.team_attempts (team_id);

-- 5. Responses Table
create table if not exists public.responses (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.team_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  -- user_input JSONB format:
  --   click: { "x": 325, "y": 288 }
  --   draw:  { "points": [{"x": 200, "y": 600}, ...] }
  user_input jsonb,
  is_correct boolean not null default false,
  awarded_marks numeric not null default 0,
  is_skipped boolean not null default false,
  answered_at timestamptz not null default now(),
  constraint uq_responses_attempt_question unique (attempt_id, question_id)
);

create index if not exists idx_responses_attempt on public.responses (attempt_id);
create index if not exists idx_responses_question on public.responses (question_id);

-- ============================================================================
-- Table Privileges (Required for Supabase anon & authenticated roles)
-- ============================================================================
grant usage on schema public to anon, authenticated;

grant select on public.sessions, public.teams, public.questions, public.team_attempts, public.responses to anon;
grant insert, update on public.team_attempts, public.responses to anon;

grant all on public.sessions, public.teams, public.questions, public.team_attempts, public.responses to authenticated;

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================
alter table public.sessions enable row level security;
alter table public.teams enable row level security;
alter table public.questions enable row level security;
alter table public.team_attempts enable row level security;
alter table public.responses enable row level security;

-- Public / Live Event Read Access
create policy "Public read sessions"
  on public.sessions for select
  using (true);

create policy "Public read teams"
  on public.teams for select
  using (true);

create policy "Public read questions"
  on public.questions for select
  using (true);

create policy "Public read team_attempts"
  on public.team_attempts for select
  using (true);

create policy "Public read responses"
  on public.responses for select
  using (true);

-- Live Event Participant Write Access (attempts & responses)
create policy "Public insert team_attempts"
  on public.team_attempts for insert
  with check (true);

create policy "Public update team_attempts"
  on public.team_attempts for update
  using (true)
  with check (true);

create policy "Public insert responses"
  on public.responses for insert
  with check (true);

create policy "Public update responses"
  on public.responses for update
  using (true)
  with check (true);

-- Authenticated Admin Full Access
create policy "Admin full access sessions"
  on public.sessions for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Admin full access teams"
  on public.teams for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Admin full access questions"
  on public.questions for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Admin full access team_attempts"
  on public.team_attempts for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Admin full access responses"
  on public.responses for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
