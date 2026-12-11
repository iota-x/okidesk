-- Journal chat (Figma 23): replies and @mentions between collaborators.
alter table public.oki_journal_comments add column if not exists reply_to uuid references public.oki_journal_comments(id) on delete set null;
alter table public.oki_journal_comments add column if not exists mentions text[] not null default '{}';
