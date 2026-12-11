import 'dotenv/config'
import { pool } from './pool.js'

const schema = `
create extension if not exists "uuid-ossp";

create table if not exists users (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  email text unique not null,
  password_hash text,
  role text not null default 'candidate',
  auth_provider text not null default 'local',
  google_id text unique,
  provider_id text,
  phone text,
  avatar_url text,
  email_verified boolean not null default false,
  failed_login_attempts int not null default 0,
  lockout_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists interviews (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references users(id) on delete cascade,
  title text not null,
  topic text not null default '',
  target_role text default '',
  job_description text default '',
  difficulty text not null default 'intermediate',
  questions jsonb default '[]'::jsonb,
  status text not null default 'scheduled',
  overall_score numeric default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists interview_answers (
  id uuid primary key default uuid_generate_v4(),
  interview_id uuid references interviews(id) on delete cascade,
  question text not null,
  transcript text not null,
  nlp_score numeric default 0,
  cv_score numeric default 0,
  feedback jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists reports (
  id uuid primary key default uuid_generate_v4(),
  interview_id uuid references interviews(id) on delete cascade,
  summary text not null,
  strengths jsonb default '[]'::jsonb,
  risks jsonb default '[]'::jsonb,
  recommendation text not null,
  analysis jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists resumes (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references users(id) on delete set null,
  target_role text not null,
  source_file text default '',
  resume_text text default '',
  analysis jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists roadmaps (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references users(id) on delete set null,
  goal text not null,
  current_level text not null,
  timeline text not null,
  hours_per_week integer not null default 10,
  roadmap jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists password_resets (
  id uuid primary key default uuid_generate_v4(),
  email text not null,
  token text not null,
  otp text not null,
  expires_at timestamptz not null,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists otps (
  id uuid primary key default uuid_generate_v4(),
  email text not null,
  otp_hash text not null,
  purpose text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists mcq_progress (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references users(id) on delete cascade,
  domain text not null,
  answers jsonb not null default '{}'::jsonb,
  current_index integer not null default 0,
  score integer not null default 0,
  total_questions integer not null default 100,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, domain)
);

-- Performance Indexes
create index if not exists idx_users_email on users(email);
create index if not exists idx_interviews_user_id on interviews(user_id);
create index if not exists idx_interviews_created_at on interviews(created_at desc);
create index if not exists idx_interviews_status on interviews(status);
create index if not exists idx_interview_answers_interview_id on interview_answers(interview_id);
create index if not exists idx_interview_answers_created_at on interview_answers(created_at asc);
create index if not exists idx_reports_interview_id on reports(interview_id);
create index if not exists idx_reports_created_at on reports(created_at desc);
create index if not exists idx_resumes_user_id on resumes(user_id);
create index if not exists idx_roadmaps_user_id on roadmaps(user_id);
create index if not exists idx_password_resets_email on password_resets(email);
create index if not exists idx_password_resets_token on password_resets(token);
create index if not exists idx_password_resets_otp on password_resets(otp);
create index if not exists idx_otps_email_purpose on otps(email, purpose);
create index if not exists idx_otps_expires_at on otps(expires_at);

-- Alter table migrations
alter table users alter column password_hash drop not null;
alter table users add column if not exists auth_provider text not null default 'local';
alter table users add column if not exists google_id text unique;
alter table users add column if not exists provider_id text;
alter table users add column if not exists phone text;
alter table users add column if not exists avatar_url text;
alter table users add column if not exists email_verified boolean not null default false;
alter table users add column if not exists failed_login_attempts int not null default 0;
alter table users add column if not exists lockout_until timestamptz;
alter table users add column if not exists updated_at timestamptz not null default now();

alter table interviews add column if not exists topic text not null default '';
alter table interviews alter column target_role drop not null;
alter table interviews add column if not exists job_description text default '';
alter table interviews add column if not exists difficulty text not null default 'intermediate';
alter table interviews add column if not exists questions jsonb default '[]'::jsonb;
alter table interviews add column if not exists completed_at timestamptz;
alter table reports add column if not exists analysis jsonb default '{}'::jsonb;
create index if not exists idx_mcq_progress_user_domain on mcq_progress(user_id, domain);
`

await pool.query(schema)
console.log('Database schema is ready.')
await pool.end()
