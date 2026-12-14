-- 034: "I miei mazzi" (his request 14/12): every account keeps its own decklists, private, to edit
-- and reuse when publishing the list of a tappa. Only the owner of the account reads and writes them.
create table if not exists public.my_decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  raw text not null check (length(raw) between 1 and 20000),
  main jsonb not null default '[]'::jsonb,
  side jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists my_decks_user on public.my_decks (user_id, updated_at desc);
alter table public.my_decks enable row level security;
drop policy if exists my_decks_own on public.my_decks;
create policy my_decks_own on public.my_decks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.my_decks to authenticated;

-- updated_at, and at most 100 decks per account
create or replace function private.my_decks_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' and (select count(*) from my_decks where user_id = new.user_id) >= 100 then
    raise exception 'Hai già 100 mazzi salvati: eliminane qualcuno.';
  end if;
  return new;
end $$;
drop trigger if exists my_decks_touch on public.my_decks;
create trigger my_decks_touch before insert or update on public.my_decks for each row execute function private.my_decks_touch();

-- Registro (migration 029): saved / changed / removed deck
create or replace function private.log_my_decks() returns trigger
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); r jsonb := to_jsonb(coalesce(new, old));
begin
  if u is null then return null; end if;
  begin
    perform private.log_add(u, case tg_op when 'INSERT' then 'ha salvato tra i suoi mazzi' when 'DELETE' then 'ha eliminato dai suoi mazzi' else 'ha modificato il suo mazzo' end,
      r->>'name', '{}', tg_op = 'UPDATE');
  exception when others then null;
  end;
  return null;
end $$;
drop trigger if exists log_activity on public.my_decks;
create trigger log_activity after insert or update or delete on public.my_decks for each row execute function private.log_my_decks();
