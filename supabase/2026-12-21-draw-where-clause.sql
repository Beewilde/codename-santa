-- 2026-12-21 · Fix "DELETE requires a WHERE clause" when running the draw.
-- Supabase blocks DELETE and UPDATE statements that have no WHERE clause when they
-- come through the API (the pg_safeupdate guard). admin_draw cleared its tables with
-- bare "delete from pairs;" etc., so the draw failed and nothing was saved.
-- Same admin_draw as 2026-12-13-sealed-wall.sql; only the clearing lines changed:
-- each DELETE / UPDATE now has an explicit WHERE that matches every row.
-- Safe to run twice. Run in Supabase → SQL Editor → New query → paste all → Run.
begin;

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
  delete from pairs where true;
  delete from questions where true;
  delete from guesses where true;
  delete from reveals where true;
  update participants set gift_bought = false where gift_bought is distinct from false;
  with o as (select id, row_number() over (order by random()) rn from participants)
  insert into pairs(giver_id, receiver_id, position)
  select a.id, b.id, a.rn from o a join o b on b.rn = (a.rn % n) + 1;
  update settings set phase = 'drawn', draw_at = now() where id = 1;
  perform _open_wall();
  return jsonb_build_object('ok', true, 'count', n);
end $function$;

commit;
