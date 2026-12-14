-- 035: deck image for "I miei mazzi" (his request 14/12): the art of one card of the deck (Scryfall art_crop URL).
alter table public.my_decks add column if not exists cover text
  check (cover is null or (length(cover) < 300 and cover like 'https://cards.scryfall.io/%'));
