-- Store details editable by the store itself (replace content/stores.json and the Sheets).
-- tappa_weekday follows JavaScript getDay(): 0 = domenica ... 6 = sabato.
alter table stores add column fee text;

create function public.set_store_info(p_store text, p_info jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.can_edit_store(p_store) then raise exception 'Non puoi modificare questo negozio'; end if;
  update stores set
    tappa_weekday = nullif(p_info->>'weekday', '')::smallint,
    tappa_time = nullif(p_info->>'time', '')::time,
    fee = nullif(trim(p_info->>'fee'), ''),
    address = nullif(trim(p_info->>'address'), ''),
    area = nullif(trim(p_info->>'area'), ''),
    links = coalesce((select jsonb_object_agg(k, v) from jsonb_each_text(coalesce(p_info->'links', '{}')) as e(k, v)
                      where k in ('Facebook', 'Instagram', 'Sito') and v ~ '^https?://'), '{}')
  where id = p_store;
end $$;
revoke execute on function public.set_store_info(text, jsonb) from anon, public;
grant execute on function public.set_store_info(text, jsonb) to authenticated;

-- Seed (8/12/2026) from content/stores.json + official calendar image.
update stores set tappa_weekday=2, tappa_time='21:30', fee='5 €', address='Viale Leonardo da Vinci 279/283, 00145 Roma', area='Marconi', links='{"Facebook": "https://www.facebook.com/ilcovodelnerd.roma/", "Sito": "https://www.ilcovodelnerd.com/il-covo-del-nerd-roma/"}'::jsonb where id='covo-del-nerd';
update stores set tappa_weekday=5, tappa_time='21:00', fee='5,50 €', address='Via Adolfo Albertazzi 74/76, 00137 Roma', area='Talenti', links='{}'::jsonb where id='golden-store';
update stores set tappa_weekday=4, tappa_time='21:00', fee='5,50 €', address='Via Pian Sillano 5, 00146 Roma', area='Magliana', links='{"Sito": "https://magliananerd.it/", "Instagram": "https://www.instagram.com/magliananerd/"}'::jsonb where id='magliana-nerd';
update stores set tappa_weekday=0, tappa_time='16:00', fee='6,50 €', address='Via Pietro Adami 53C, Roma', area=null, links='{"Facebook": "https://www.facebook.com/nerdparadiseroma/"}'::jsonb where id='nerd-paradise';
update stores set tappa_weekday=1, tappa_time='21:00', fee='5 €', address='Via Mar Rosso 51, 00122 Roma', area='Ostia', links='{"Facebook": "https://www.facebook.com/people/Power-Nine/100063468281898/"}'::jsonb where id='power-nine';
update stores set tappa_weekday=5, tappa_time='21:30', fee='5 €', address='Via dei Fontej 16 A/B, 00174 Roma', area='Tuscolano', links='{"Sito": "https://www.latorredelminotauro.it/", "Facebook": "https://www.facebook.com/LaTorreDelMinotauro"}'::jsonb where id='torre-del-minotauro';
update stores set tappa_weekday=1, tappa_time='21:00', fee='5,50 €', address='Via dei Piceni 29, 00185 Roma', area='San Lorenzo', links='{"Sito": "https://thehideoutroma.org/"}'::jsonb where id='the-hideout';
update stores set tappa_weekday=3, tappa_time='21:00', fee='5,50 €', address='Via della Folgarella 60, 00043 Ciampino', area='Ciampino', links='{"Sito": "https://warmaster.it/", "Instagram": "https://www.instagram.com/warmaster_store/", "Facebook": "https://www.facebook.com/warmaster.giochiefumetti"}'::jsonb where id='warmaster';
update stores set tappa_weekday=0, tappa_time='11:30', fee='5,50 €', address='Via della Fonte Meravigliosa 64, 00143 Roma', area='Ardeatino', links='{"Facebook": "https://www.facebook.com/Wildfirestore/"}'::jsonb where id='wildfire';
update stores set tappa_weekday=3, tappa_time='18:30', fee='5 €', address='Via Lorenzo da Pietrasanta 14, 00154 Roma', area='Ostiense', links='{"Sito": "https://draw4.gg/"}'::jsonb where id='draw4';
update stores set tappa_weekday=4, tappa_time='21:30', fee='5 €', address='Via Pasquale II, Mercato Primavalle box 36, 00168 Roma', area='Primavalle', links='{}'::jsonb where id='laboratorio';
update stores set tappa_weekday=2, tappa_time='21:00', fee='10 €', address='Via Borgo Ticino snc, Mercato Casalotti box 47, 00166 Roma', area='Casalotti', links='{"Sito": "https://grandlinecardsroma.it/", "Instagram": "https://www.instagram.com/grandlinecards.roma"}'::jsonb where id='grand-line-cards';
