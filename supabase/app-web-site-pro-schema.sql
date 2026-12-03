-- App Web Site Pro: run once in Supabase SQL Editor.
create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null, public_url text, github_owner text not null, github_repo text not null, github_branch text not null default 'main',
 vercel_project_id text not null, vercel_name text not null, files jsonb not null default '[]'::jsonb, version integer not null default 1,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists projects_owner_updated_idx on public.projects(owner_id,updated_at desc);
alter table public.projects enable row level security;
drop policy if exists "Users can read own projects" on public.projects;
create policy "Users can read own projects" on public.projects for select to authenticated using (auth.uid()=owner_id);
drop policy if exists "Users can insert own projects" on public.projects;
create policy "Users can insert own projects" on public.projects for insert to authenticated with check (auth.uid()=owner_id);
drop policy if exists "Users can update own projects" on public.projects;
create policy "Users can update own projects" on public.projects for update to authenticated using (auth.uid()=owner_id) with check (auth.uid()=owner_id);
create table if not exists public.project_versions (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade, version integer not null, files jsonb not null, created_at timestamptz not null default now()
);
create index if not exists project_versions_project_idx on public.project_versions(project_id,version desc);
alter table public.project_versions enable row level security;
drop policy if exists "Users can read own project versions" on public.project_versions;
create policy "Users can read own project versions" on public.project_versions for select to authenticated using (auth.uid()=owner_id);
-- No public INSERT/UPDATE policies: writes happen in the authenticated Edge Function using the server-only service role key.


-- V4.0 Android APK builds
create table if not exists public.app_builds (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  app_name text not null,
  package_id text not null,
  status text not null default 'queued' check (status in ('queued','building','success','failed')),
  download_url text,
  storage_path text,
  file_size bigint,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists app_builds_owner_created_idx on public.app_builds(owner_id, created_at desc);
alter table public.app_builds enable row level security;
drop policy if exists "Users can view their own APK builds" on public.app_builds;
create policy "Users can view their own APK builds" on public.app_builds for select using (auth.uid() = owner_id);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('generated-apks','generated-apks',false,52428800,array['application/vnd.android.package-archive','application/octet-stream'])
on conflict (id) do nothing;
