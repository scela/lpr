-- 020: stores can save more channels (social, WhatsApp/Telegram/Discord, website) in stores.links.
create or replace function public.set_store_info(p_store text, p_info jsonb) returns void
language plpgsql security definer set search_path to 'public' as $function$
begin
  if not private.can_edit_store(p_store) then raise exception 'Non puoi modificare questo negozio'; end if;
  update stores set
    tappa_weekday = nullif(p_info->>'weekday', '')::smallint,
    tappa_time = nullif(p_info->>'time', '')::time,
    fee = nullif(trim(p_info->>'fee'), ''),
    address = nullif(trim(p_info->>'address'), ''),
    area = nullif(trim(p_info->>'area'), ''),
    links = coalesce((select jsonb_object_agg(k, v) from jsonb_each_text(coalesce(p_info->'links', '{}')) as e(k, v)
      where k in ('Instagram', 'Facebook', 'WhatsApp', 'Telegram', 'Discord', 'TikTok', 'YouTube', 'Twitch', 'X', 'Sito')
        and v ~ '^https://' and length(v) <= 300), '{}')
  where id = p_store;
end $function$;
