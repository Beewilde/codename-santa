-- 2026-12-19 · Raise the wish limit from 7 to 20.
-- Same _register as 2026-12-13-sealed-wall.sql, only the maximum changed.
-- Safe to run twice. Run in Supabase → SQL Editor.
begin;

create or replace function public._register(p_name text, p_pin text, p_wishes jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare n text := btrim(coalesce(p_name,'')); w jsonb; pid uuid;
begin
  if char_length(n) < 1 or char_length(n) > 40 then return jsonb_build_object('error','Please enter your name (max 40 characters).'); end if;
  if coalesce(p_pin,'') !~ '^\d{4}$' then return jsonb_build_object('error','PIN must be exactly 4 digits.'); end if;
  if exists (select 1 from participants where name_key = lower(n)) then
    return jsonb_build_object('error','That name is already registered. Use "I already registered" to log in.');
  end if;
  w := _clean_wishes(p_wishes);
  if jsonb_array_length(w) < 3 then return jsonb_build_object('error','Please add at least 3 wishes.'); end if;
  if jsonb_array_length(w) > 20 then return jsonb_build_object('error','Maximum of 20 wishes.'); end if;
  insert into participants(name, pin_hash, codename)
  values (n, crypt(p_pin, gen_salt('bf')), case when _wall_sealed() then null else _new_codename() end) returning id into pid;
  perform _set_wishes(pid, w);
  return jsonb_build_object('id', pid, 'name', n);
end $function$;
revoke execute on function public._register(text, text, jsonb) from public, anon, authenticated;

commit;
