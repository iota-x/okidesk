-- 0003: sharing hardening
-- 1) Accounts created by Okidesk's instant signup never proved they own their email.
--    They carry app_metadata.oki_unverified = true (app_metadata is NOT user-writable)
--    until they open a link sent to that address. Until then, journals shared to
--    that address stay hidden: oki_my_email() returns '' for them.
--    Read from auth.users (security definer), not the JWT, so clearing the flag
--    takes effect immediately without a token refresh.
create or replace function public.oki_my_email() returns text
language sql stable security definer set search_path = public, auth as $$
  select coalesce((
    select lower(u.email) from auth.users u
    where u.id = auth.uid()
      and coalesce(u.raw_app_meta_data ->> 'oki_unverified', 'false') <> 'true'
  ), '')
$$;
revoke all on function public.oki_my_email() from public, anon;
grant execute on function public.oki_my_email() to authenticated;

-- 2) Editors may change a shared journal's content, not who owns it or who can see it.
create or replace function public.oki_journals_guard() returns trigger
language plpgsql as $$
begin
  if auth.uid() is distinct from old.user_id then
    new.user_id    := old.user_id;
    new.visibility := old.visibility;
    new.owner_name := old.owner_name;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

drop trigger if exists oki_journals_guard on public.oki_journals;
create trigger oki_journals_guard before update on public.oki_journals
  for each row execute function public.oki_journals_guard();
