-- Codename: Santa — "sealed wall" update (2026-12-13)
-- Run once in Supabase: SQL Editor → New query → paste all of this → Run.
--
-- What it changes:
--  1. While registration is open the Wish Wall is SEALED: nobody gets a codename yet,
--     so a new tag can't be matched to the person who just joined.
--  2. When registration closes (deadline passes, admin locks it, or the draw runs),
--     everyone gets a random codename at the same moment.
--  3. The wall only ever returns codenames. Wishes are no longer sent to the public;
--     only your Santa (My mission) and the Reveal Stage can read them.
--  4. My mission now tells you your own codename, once the wall is open.
-- Safe to run more than once.

begin;

-- codenames can now be empty until registration closes
alter table public.participants alter column codename drop not null;

-- Is the wall still sealed? (registration phase and the deadline hasn't passed)
create or replace function public._wall_sealed()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select s.phase = 'registration' and now() <= s.reg_close_at from settings s where s.id = 1;
$$;

-- Give every person without a codename a random one, all in one go. Does nothing while sealed.
create or replace function public._open_wall()
returns void language plpgsql security definer set search_path to 'public' as $$
declare p record;
begin
  if _wall_sealed() then return; end if;
  if not exists (select 1 from participants where codename is null) then return; end if;
  perform pg_advisory_xact_lock(724251);  -- two visitors at the same moment can't double-assign
  for p in select id from participants where codename is null order by random() loop
    update participants set codename = _new_codename() where id = p.id and codename is null;
  end loop;
end $$;

-- helpers are internal only, like the other _ functions
revoke execute on function public._wall_sealed() from public, anon, authenticated;
revoke execute on function public._open_wall() from public, anon, authenticated;

-- if anyone already joined while the wall should be sealed, take their codename back
update public.participants set codename = null where public._wall_sealed();

-- Registering no longer hands out a codename while the wall is sealed
-- (an admin adding someone after the wall opened still gets one straight away).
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
  if jsonb_array_length(w) > 7 then return jsonb_build_object('error','Maximum of 7 wishes.'); end if;
  insert into participants(name, pin_hash, codename)
  values (n, crypt(p_pin, gen_salt('bf')), case when _wall_sealed() then null else _new_codename() end) returning id into pid;
  perform _set_wishes(pid, w);
  return jsonb_build_object('id', pid, 'name', n);
end $function$;

-- The wall: nothing while sealed, then codenames only (no wishes), in random order
create or replace function public.wall()
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
begin
  if _wall_sealed() then return '[]'::jsonb; end if;
  perform _open_wall();
  return (select coalesce(jsonb_agg(jsonb_build_object('codename', codename) order by random()), '[]'::jsonb)
          from participants where codename is not null);
end $function$;

-- public_info also says whether the wall is sealed
create or replace function public.public_info()
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object(
    'budget_min', s.budget_min, 'budget_max', s.budget_max,
    'reg_close_at', s.reg_close_at, 'reveal_at', s.reveal_at,
    'prize', s.prize, 'phase', s.phase,
    'admin_set', s.admin_pin_hash is not null,
    'sealed', s.phase = 'registration' and now() <= s.reg_close_at,
    'count', (select count(*) from participants),
    'bought', (select count(*) from participants where gift_bought),
    'names', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name_key), '[]'::jsonb) from participants)
  ) from settings s where s.id = 1;
$function$;

-- My mission: adds your own codename (only to you, only once the wall is open)
create or replace function public.mission(p_id uuid, p_pin text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r participants; s settings; res jsonb; rid uuid; sealed boolean;
begin
  r := _auth(p_id, p_pin);
  if r.id is null then return jsonb_build_object('error','Session expired. Please log in again.'); end if;
  perform _open_wall();
  sealed := _wall_sealed();
  select * into s from settings where id = 1;
  res := jsonb_build_object(
    'me', jsonb_build_object('id', r.id, 'name', r.name),
    'my_wishes', _wishes_of(r.id),
    'my_codename', case when sealed then null else (select codename from participants where id = r.id) end,
    'sealed', sealed,
    'gift_bought', r.gift_bought,
    'my_guess', (select santa_id from guesses where guesser_id = r.id),
    'phase', s.phase,
    'drawn', s.phase in ('drawn','reveal'));
  if s.phase in ('drawn','reveal') then
    select receiver_id into rid from pairs where giver_id = r.id;
    if rid is not null then
      res := res || jsonb_build_object(
        'target', (select jsonb_build_object('codename', codename, 'wishes', _wishes_of(id)) from participants where id = rid),
        'asked', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'question', question, 'answer', answer) order by asked_at), '[]'::jsonb) from questions where giver_id = r.id and receiver_id = rid),
        'inbox', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'question', question, 'answer', answer) order by asked_at), '[]'::jsonb) from questions where receiver_id = r.id));
    end if;
  end if;
  return res;
end $function$;

-- Locking registration opens the wall right away
create or replace function public.admin_set_phase(p_pin text, p_phase text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare s settings;
begin
  if not _admin_ok(p_pin) then return jsonb_build_object('error','Wrong admin PIN.'); end if;
  select * into s from settings where id = 1;
  if p_phase in ('registration','locked') then
    if s.phase not in ('registration','locked') then return jsonb_build_object('error','The draw already happened.'); end if;
  elsif p_phase = 'reveal' then
    if s.phase <> 'drawn' then return jsonb_build_object('error','Run the draw first.'); end if;
    if now() < s.reveal_at - interval '3 hours' then
      return jsonb_build_object('error','Reveal opens 3 hours before reveal time. Use Demo mode to rehearse.');
    end if;
  else
    return jsonb_build_object('error','Unknown phase.');
  end if;
  update settings set phase = p_phase where id = 1;
  perform _open_wall();
  return jsonb_build_object('ok', true);
end $function$;

-- The draw always makes sure everyone has a codename first
create or replace function public.admin_draw(p_pin text, p_force boolean default false)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare s settings; n int;
begin
  if not _admin_ok(p_pin) then return jsonb_build_object('error','Wrong admin PIN.'); end if;
  select * into s from settings where id = 1;
  if s.phase = 'reveal' then return jsonb_build_object('error','Reveal night has started.'); end if;
  if s.phase = 'drawn' and not coalesce(p_force,false) then return jsonb_build_object('error','The draw already happened.'); end if;
  select count(*) into n from participants;
  if n < 3 then return jsonb_build_object('error','Need at least 3 people to draw.'); end if;
  delete from pairs; delete from questions; delete from guesses; delete from reveals;
  update participants set gift_bought = false;
  with o as (select id, row_number() over (order by random()) rn from participants)
  insert into pairs(giver_id, receiver_id, position)
  select a.id, b.id, a.rn from o a join o b on b.rn = (a.rn % n) + 1;
  update settings set phase = 'drawn', draw_at = now() where id = 1;
  perform _open_wall();
  return jsonb_build_object('ok', true, 'count', n);
end $function$;

commit;
