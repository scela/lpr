-- Players can show their social profiles on their public page (set from Impostazioni).
alter table public.players add column if not exists socials jsonb not null default '{}'::jsonb;

create or replace function public.set_my_socials(p_socials jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid; k text; v text;
begin
  select player_id into pid from player_claims where user_id = auth.uid() and status = 'approved';
  if pid is null then raise exception 'Account non ancora collegato a un giocatore'; end if;
  if p_socials is null or jsonb_typeof(p_socials) <> 'object' then raise exception 'Dati non validi'; end if;
  for k, v in select key, value from jsonb_each_text(p_socials) loop
    if k not in ('instagram', 'facebook', 'tiktok', 'youtube', 'twitch', 'x') then raise exception 'Social non previsto: %', k; end if;
    if length(v) > 200 or v !~* '^https://([a-z0-9-]+\.)*(instagram\.com|facebook\.com|tiktok\.com|youtube\.com|youtu\.be|twitch\.tv|x\.com|twitter\.com)/[^\s<>"]+$' then
      raise exception 'Link non valido per %', k; end if;
  end loop;
  update players set socials = p_socials where id = pid;
end $$;
revoke execute on function public.set_my_socials(jsonb) from anon, public;
grant execute on function public.set_my_socials(jsonb) to authenticated;
