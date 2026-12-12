-- 028: every player can pick their 3 favourite Magic cards, with the printing (his request 12/12).
-- players.fav_cards = [{ name, set, cn, img }] (img = Scryfall image, art_crop for the profile strip).
alter table public.players add column if not exists fav_cards jsonb not null default '[]'::jsonb;

create or replace function public.set_my_fav_cards(p_cards jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid; c jsonb; clean jsonb := '[]'::jsonb;
begin
  select player_id into pid from player_claims where user_id = auth.uid() and status = 'approved';
  if pid is null then raise exception 'Account non ancora collegato a un giocatore'; end if;
  if p_cards is null or jsonb_typeof(p_cards) <> 'array' or jsonb_array_length(p_cards) > 3 then raise exception 'Massimo 3 carte'; end if;
  for c in select value from jsonb_array_elements(p_cards) loop
    if jsonb_typeof(c) <> 'object' or length(coalesce(c->>'name', '')) not between 1 and 150
       or length(coalesce(c->>'set', '')) > 10 or length(coalesce(c->>'cn', '')) > 12
       or coalesce(c->>'img', '') !~ '^https://cards\.scryfall\.io/[A-Za-z0-9_./-]+(\?[0-9]+)?$' then
      raise exception 'Carta non valida'; end if;
    clean := clean || jsonb_build_array(jsonb_build_object('name', c->>'name', 'set', c->>'set', 'cn', c->>'cn', 'img', c->>'img'));
  end loop;
  update players set fav_cards = clean where id = pid;
end $$;
revoke execute on function public.set_my_fav_cards(jsonb) from anon, public;
grant execute on function public.set_my_fav_cards(jsonb) to authenticated;
