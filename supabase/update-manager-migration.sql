-- Update Manager: persistent Android projects and source history.
-- Run once in Supabase SQL Editor after the existing app-web-site-pro-schema.sql.
create table if not exists public.android_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  app_name text not null,
  package_id text not null,
  github_owner text not null,
  github_repo text not null,
  github_branch text not null default 'main',
  github_path text not null,
  source_files jsonb not null default '[]'::jsonb,
  android_permissions jsonb not null default '[]'::jsonb,
  logo_data text,
  version_name text not null default '1.0.0',
  version_code integer not null default 1,
  status text not null default 'building' check (status in ('building','success','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, package_id)
);
create index if not exists android_projects_owner_updated_idx
  on public.android_projects(owner_id, updated_at desc);
alter table public.android_projects enable row level security;
drop policy if exists "Users can read their own Android projects" on public.android_projects;
create policy "Users can read their own Android projects" on public.android_projects
  for select to authenticated using (auth.uid() = owner_id);

create table if not exists public.android_project_versions (
  id uuid primary key default gen_random_uuid(),
  app_project_id uuid not null references public.android_projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  version_name text not null,
  version_code integer not null,
  source_files jsonb not null,
  android_permissions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.android_project_versions add column if not exists android_permissions jsonb not null default '[]'::jsonb;
create index if not exists android_project_versions_idx
  on public.android_project_versions(app_project_id, version_code desc);
alter table public.android_project_versions enable row level security;
drop policy if exists "Users can read their own Android source history" on public.android_project_versions;
create policy "Users can read their own Android source history" on public.android_project_versions
  for select to authenticated using (auth.uid() = owner_id);

alter table public.android_projects add column if not exists android_permissions jsonb not null default '[]'::jsonb;
alter table public.app_builds add column if not exists app_project_id uuid references public.android_projects(id) on delete cascade;
alter table public.app_builds add column if not exists version_name text not null default '1.0.0';
alter table public.app_builds add column if not exists version_code integer not null default 1;
create index if not exists app_builds_project_created_idx
  on public.app_builds(app_project_id, created_at desc);
