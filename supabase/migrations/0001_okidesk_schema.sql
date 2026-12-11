-- Okidesk schema. Lives in the shared Supabase project next to Semwise,
-- so EVERY object is prefixed oki_ and nothing outside oki_* is touched.
-- Row-level security: a student only ever sees their own rows; journals
-- can additionally be read (viewer) or edited (editor) by invited emails.

create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.oki_touch() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

create or replace function public.oki_my_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

-- ---------- profile ----------
create table if not exists public.oki_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  icon text not null default 'spark',          -- app icon choice (screen 36)
  phone text,
  university text,
  course text,
  theme text not null default 'system' check (theme in ('light','dark','system')),
  accent text not null default 'ink',
  ai_settings jsonb not null default '{"tone":"friendly","length":"short","use_files":true,"use_journals":false,"companion":false}'::jsonb,
  notify jsonb not null default '{"deadlines":true,"submissions":true,"daily":false}'::jsonb,
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- modules (courses) ----------
create table if not exists public.oki_modules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code text,
  name text not null,
  color text not null default 'sky',
  tutor text,
  tutor_email text,
  room text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists oki_modules_user on public.oki_modules(user_id);

-- ---------- timetable / calendar events ----------
create table if not exists public.oki_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  module_id uuid references public.oki_modules(id) on delete set null,
  title text not null,
  kind text not null default 'class' check (kind in ('class','event','exam','other')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text,
  repeat text not null default 'none' check (repeat in ('none','weekly')),
  repeat_until date,
  notes text,
  source text not null default 'manual' check (source in ('manual','import','google')),
  external_id text,
  created_at timestamptz not null default now()
);
create index if not exists oki_events_user_time on public.oki_events(user_id, starts_at);

-- ---------- deadlines ----------
create table if not exists public.oki_deadlines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  module_id uuid references public.oki_modules(id) on delete set null,
  title text not null,
  due_at timestamptz not null,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  weight text,
  notes text,
  source text not null default 'manual' check (source in ('manual','import','google','ai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists oki_deadlines_user_due on public.oki_deadlines(user_id, due_at);

-- ---------- briefs (one per deadline, optional) ----------
create table if not exists public.oki_briefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deadline_id uuid unique references public.oki_deadlines(id) on delete cascade,
  module_id uuid references public.oki_modules(id) on delete set null,
  title text not null,
  body text not null default '',
  file_id uuid,
  summary text,
  plan jsonb,                -- [{step, done, due}] produced by AI, editable
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- files / resources ----------
create table if not exists public.oki_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  module_id uuid references public.oki_modules(id) on delete set null,
  deadline_id uuid references public.oki_deadlines(id) on delete set null,
  kind text not null default 'file' check (kind in ('file','link','note')),
  name text not null,
  url text,
  storage_path text,
  mime text,
  size bigint,
  text_content text,         -- extracted text / note body, used by search + AI
  tags text[] not null default '{}',
  is_draft boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists oki_files_user on public.oki_files(user_id, created_at desc);
alter table public.oki_briefs drop constraint if exists oki_briefs_file_fk;
alter table public.oki_briefs add constraint oki_briefs_file_fk foreign key (file_id) references public.oki_files(id) on delete set null;

-- ---------- journals ----------
create table if not exists public.oki_journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  module_id uuid references public.oki_modules(id) on delete set null,
  deadline_id uuid references public.oki_deadlines(id) on delete set null,
  title text not null default 'Untitled entry',
  content jsonb not null default '[]'::jsonb,   -- canvas blocks
  plain_text text not null default '',
  mood text,
  visibility text not null default 'private' check (visibility in ('private','shared')),
  owner_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists oki_journals_user on public.oki_journals(user_id, updated_at desc);

create table if not exists public.oki_journal_shares (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.oki_journals(id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'viewer' check (role in ('viewer','editor')),
  created_at timestamptz not null default now(),
  unique (journal_id, email)
);

create table if not exists public.oki_journal_comments (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.oki_journals(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text,
  body text not null,
  created_at timestamptz not null default now()
);

-- ---------- submissions ----------
create table if not exists public.oki_destinations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  module_id uuid references public.oki_modules(id) on delete set null,
  kind text not null check (kind in ('portal','drive','email','in_person')),
  label text not null,
  target text,               -- url or email address
  instructions text,
  created_at timestamptz not null default now()
);

create table if not exists public.oki_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deadline_id uuid references public.oki_deadlines(id) on delete set null,
  destination_id uuid references public.oki_destinations(id) on delete set null,
  title text not null,
  file_ids uuid[] not null default '{}',
  note text,
  -- draft -> scheduled -> due_now (reminder fired) -> submitted (user confirmed) -> graded
  -- Okidesk never sends anything itself; 'submitted' is only set when the student confirms.
  status text not null default 'draft' check (status in ('draft','scheduled','submitted','graded','cancelled')),
  scheduled_for timestamptz,
  remind_minutes int not null default 30,
  submitted_at timestamptz,
  proof_url text,
  grade text,
  feedback text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists oki_submissions_user on public.oki_submissions(user_id, scheduled_for);

-- ---------- AI chat ----------
create table if not exists public.oki_chat_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'New chat',
  mode text not null default 'chat' check (mode in ('chat','summarize','find','doubts','companion','journal')),
  context jsonb,             -- e.g. {journal_id} or {brief_id}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.oki_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.oki_chat_threads(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  sources jsonb not null default '[]'::jsonb,  -- [{type,id,title}] where the answer came from
  created_at timestamptz not null default now()
);
create index if not exists oki_messages_thread on public.oki_messages(thread_id, created_at);

-- ---------- connections & imports ----------
create table if not exists public.oki_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider text not null check (provider in ('google_calendar','ics','drive','email','moodle','canvas','other')),
  label text,
  status text not null default 'connected' check (status in ('connected','error','disconnected')),
  url text,                  -- for ics feeds
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, provider, url)
);

create table if not exists public.oki_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source_name text not null,
  source_kind text not null default 'text' check (source_kind in ('text','file','ics','link')),
  raw_text text,
  detected jsonb not null default '[]'::jsonb,  -- [{title,date,time,kind,module,confidence,accepted}]
  status text not null default 'review' check (status in ('review','done','discarded')),
  created_at timestamptz not null default now()
);

-- ---------- updated_at triggers ----------
do $$ declare t text; begin
  foreach t in array array['oki_profiles','oki_deadlines','oki_briefs','oki_journals','oki_submissions','oki_chat_threads'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.oki_touch()', t, t);
  end loop;
end $$;

-- ---------- RLS ----------
do $$ declare t text; begin
  foreach t in array array['oki_modules','oki_events','oki_deadlines','oki_briefs','oki_files','oki_destinations',
                           'oki_submissions','oki_chat_threads','oki_messages','oki_connections','oki_imports'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists oki_own on public.%I', t);
    execute format('create policy oki_own on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

alter table public.oki_profiles enable row level security;
drop policy if exists oki_own on public.oki_profiles;
create policy oki_own on public.oki_profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- journals: owner full access; invited emails read, editors update
alter table public.oki_journals enable row level security;
alter table public.oki_journal_shares enable row level security;
alter table public.oki_journal_comments enable row level security;

create or replace function public.oki_journal_role(j uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from oki_journals where id = j and user_id = auth.uid()) then 'owner'
    else (select role from oki_journal_shares s
          join oki_journals jj on jj.id = s.journal_id
          where s.journal_id = j and s.email = oki_my_email() and jj.visibility = 'shared' limit 1)
  end $$;
revoke all on function public.oki_journal_role(uuid) from public, anon;
grant execute on function public.oki_journal_role(uuid) to authenticated;

drop policy if exists oki_owner on public.oki_journals;
drop policy if exists oki_shared_read on public.oki_journals;
drop policy if exists oki_shared_edit on public.oki_journals;
create policy oki_owner on public.oki_journals for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy oki_shared_read on public.oki_journals for select to authenticated
  using (public.oki_journal_role(id) in ('viewer','editor'));
create policy oki_shared_edit on public.oki_journals for update to authenticated
  using (public.oki_journal_role(id) = 'editor') with check (public.oki_journal_role(id) = 'editor');

drop policy if exists oki_owner on public.oki_journal_shares;
drop policy if exists oki_invitee_read on public.oki_journal_shares;
create policy oki_owner on public.oki_journal_shares for all to authenticated
  using (owner_id = auth.uid() and exists (select 1 from oki_journals j where j.id = journal_id and j.user_id = auth.uid()))
  with check (owner_id = auth.uid() and exists (select 1 from oki_journals j where j.id = journal_id and j.user_id = auth.uid()));
create policy oki_invitee_read on public.oki_journal_shares for select to authenticated
  using (email = public.oki_my_email());

drop policy if exists oki_comment_read on public.oki_journal_comments;
drop policy if exists oki_comment_write on public.oki_journal_comments;
drop policy if exists oki_comment_delete on public.oki_journal_comments;
create policy oki_comment_read on public.oki_journal_comments for select to authenticated
  using (public.oki_journal_role(journal_id) is not null);
create policy oki_comment_write on public.oki_journal_comments for insert to authenticated
  with check (user_id = auth.uid() and public.oki_journal_role(journal_id) is not null);
create policy oki_comment_delete on public.oki_journal_comments for delete to authenticated
  using (user_id = auth.uid());

-- shared-with-me journals need the owner's name without exposing profiles
-- (owner_name is denormalised on oki_journals).

-- anon gets nothing on any oki_ table
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'oki\_%' loop
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------- storage: private bucket, files under <uid>/... ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('okidesk', 'okidesk', false, 26214400)
on conflict (id) do nothing;

drop policy if exists oki_storage_own on storage.objects;
create policy oki_storage_own on storage.objects for all to authenticated
  using (bucket_id = 'okidesk' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'okidesk' and (storage.foldername(name))[1] = auth.uid()::text);
