-- Security test for the owner tables (phase B1).
--
-- Impersonates two signed-in owners (Ana and Bob) and an anonymous visitor, and checks that
-- row-level security and column grants hold. It makes no lasting change: the block ends with
-- an exception that rolls everything back, and the exception message IS the report. Every
-- line should end in "ok".
--
-- Run it against any database that has the migrations applied, for example:
--   supabase db query --linked -f supabase/tests/rls_impersonation.sql
-- (or paste it into the Supabase SQL editor).

create or replace function pg_temp.expect_error(p_sql text, p_state text) returns text language plpgsql as $f$
begin
  execute p_sql;
  return 'NO ERROR (expected ' || p_state || ')';
exception when others then
  if sqlstate = p_state then return 'ok'; end if;
  return 'WRONG ERROR ' || sqlstate || ': ' || sqlerrm || ' (expected ' || p_state || ')';
end $f$;

create or replace function pg_temp.cnt(p_sql text) returns int language plpgsql as $f$
declare n int;
begin
  execute 'with q as (' || p_sql || ') select count(*) from q' into n;
  return n;
end $f$;

do $$
declare
  ua uuid := gen_random_uuid();
  ub uuid := gen_random_uuid();
  ca uuid; cb uuid;
  rid text := 'rest_' || gen_random_uuid()::text;
  g1 public.guides; g2 public.guides; g3 public.guides; gb public.guides;
  r text := '';
  n int;
begin
  insert into auth.users (id, aud, role, email) values
    (ua, 'authenticated', 'authenticated', 'ana.test@example.com'),
    (ub, 'authenticated', 'authenticated', 'bob@example.com');

  select count(*) into n from public.profiles where id in (ua, ub);
  r := r || format('profiles created by trigger: %s%s', case when n = 2 then 'ok' else 'FAIL ' || n end, E'\n');
  select count(*) into n from public.profiles where id = ua and display_name = 'Ana';
  r := r || format('display name from email: %s%s', case when n = 1 then 'ok' else 'FAIL' end, E'\n');

  -- ===== as Ana =====
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', ua::text, true);
  set local role authenticated;

  ca := public.create_couple('Ana', 'Marko');
  r := r || format('A sees her couple + partner: %s%s', case when pg_temp.cnt('select 1 from public.couples') = 1 and pg_temp.cnt('select 1 from public.partners') = 1 then 'ok' else 'FAIL' end, E'\n');
  r := r || 'second couple for same owner rejected: ' || pg_temp.expect_error(format('select public.create_couple(%L, %L)', 'X', 'Y'), '23505') || E'\n';

  insert into public.wishlist_items (couple_id, restaurant_id, added_by) values (ca, 'seed_kafana-dva-hrasta', 'owner');
  insert into public.restaurants (id, slug, source, created_by_couple, name) values (rid, 'my-place', 'user', ca, 'Ana Secret Place');
  insert into public.check_ins (couple_id, session_id, restaurant_id, verdict, occasion_tags, visited_on, actor, amount_spent)
    values (ca, 'sess-a', 'seed_kafana-dva-hrasta', 'yes', array['parents'], '2026-11-10', 'owner', 4500);

  r := r || 'A: no-tags rule (verdict no + tags): ' || pg_temp.expect_error(format('insert into public.check_ins (couple_id, session_id, restaurant_id, verdict, occasion_tags, visited_on, actor) values (%L, %L, %L, %L, array[%L], %L, %L)', ca, 'sess-x', 'seed_kafana-dva-hrasta', 'no', 'parents', '2026-11-11', 'owner'), '23514') || E'\n';
  r := r || 'A: unknown tag rejected: ' || pg_temp.expect_error(format('insert into public.check_ins (couple_id, session_id, restaurant_id, verdict, occasion_tags, visited_on, actor) values (%L, %L, %L, %L, array[%L], %L, %L)', ca, 'sess-y', 'seed_kafana-dva-hrasta', 'yes', 'made-up', '2026-11-11', 'owner'), '23514') || E'\n';
  r := r || 'A: amount over limit rejected: ' || pg_temp.expect_error(format('update public.check_ins set amount_spent = 2000000 where couple_id = %L', ca), '23514') || E'\n';
  r := r || 'A: cannot create a curated (seed) restaurant: ' || pg_temp.expect_error(format('insert into public.restaurants (id, slug, source, name) values (%L, %L, %L, %L)', 'seed_fake', 'fake', 'seed', 'Fake'), '42501') || E'\n';
  r := r || 'A: cannot edit a curated restaurant: ' || case when pg_temp.cnt('update public.restaurants set name = ''Hacked'' where id = ''seed_kafana-dva-hrasta'' returning 1') = 0 then 'ok' else 'FAIL' end || E'\n';
  r := r || 'A: cannot move her couple to another owner: ' || pg_temp.expect_error(format('update public.couples set owner_id = %L where id = %L', ub, ca), '42501') || E'\n';
  r := r || 'A: cannot change partner rotation: ' || pg_temp.expect_error(format('update public.partners set rotation = 9 where couple_id = %L', ca), '42501') || E'\n';
  r := r || 'A: cannot hand-write a guide: ' || pg_temp.expect_error(format('insert into public.guides (couple_id, slug) values (%L, %L)', ca, 'aaaaaaaaaa'), '42501') || E'\n';

  g1 := public.get_or_create_guide();
  g2 := public.get_or_create_guide();
  r := r || format('guide: created private, slug well-formed, stable: %s%s', case when g1.slug ~ '^[a-hj-km-np-z2-9]{10}$' and g1.slug = g2.slug and not g1.is_public then 'ok' else 'FAIL' end, E'\n');
  r := r || 'A: cannot choose own guide slug: ' || pg_temp.expect_error(format('update public.guides set slug = %L', 'aaaaaaaaaa'), '42501') || E'\n';
  update public.guides set is_public = true, title = 'Ana and Marko' where couple_id = ca;
  g3 := public.regenerate_guide_slug();
  r := r || format('guide: regenerate changes slug, keeps settings: %s%s', case when g3.slug <> g1.slug and g3.is_public and g3.title = 'Ana and Marko' then 'ok' else 'FAIL' end, E'\n');

  -- ===== as Bob =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', ub::text, true);
  set local role authenticated;

  r := r || 'B: cannot regenerate a guide he does not have: ' || pg_temp.expect_error('select public.regenerate_guide_slug()', 'P0002') || E'\n';
  cb := public.create_couple('Bob', 'Dana');
  gb := public.get_or_create_guide();
  r := r || format('B has his own couple and a different guide slug: %s%s', case when cb <> ca and gb.slug <> g3.slug then 'ok' else 'FAIL' end, E'\n');

  r := r || format('B sees none of Ana''s rows: %s%s', case when
      pg_temp.cnt(format('select 1 from public.couples where id = %L', ca)) = 0
      and pg_temp.cnt(format('select 1 from public.partners where couple_id = %L', ca)) = 0
      and pg_temp.cnt(format('select 1 from public.wishlist_items where couple_id = %L', ca)) = 0
      and pg_temp.cnt(format('select 1 from public.check_ins where couple_id = %L', ca)) = 0
      and pg_temp.cnt(format('select 1 from public.guides where couple_id = %L', ca)) = 0
      and pg_temp.cnt(format('select 1 from public.restaurants where id = %L', rid)) = 0
      and pg_temp.cnt(format('select 1 from public.profiles where id = %L', ua)) = 0
    then 'ok' else 'FAIL' end, E'\n');
  r := r || format('B sees exactly his own couple: %s%s', case when pg_temp.cnt('select 1 from public.couples') = 1 then 'ok' else 'FAIL' end, E'\n');
  r := r || format('B can read the curated list (50): %s%s', case when pg_temp.cnt('select 1 from public.restaurants where source = ''seed''') = 50 then 'ok' else 'FAIL' end, E'\n');

  r := r || 'B: cannot add to Ana''s wishlist: ' || pg_temp.expect_error(format('insert into public.wishlist_items (couple_id, restaurant_id, added_by) values (%L, %L, %L)', ca, 'seed_burek-kod-mire', 'owner'), '42501') || E'\n';
  r := r || 'B: cannot wishlist Ana''s private restaurant: ' || pg_temp.expect_error(format('insert into public.wishlist_items (couple_id, restaurant_id, added_by) values (%L, %L, %L)', cb, rid, 'owner'), '42501') || E'\n';
  r := r || 'B: cannot check in at Ana''s private restaurant: ' || pg_temp.expect_error(format('insert into public.check_ins (couple_id, session_id, restaurant_id, verdict, visited_on, actor) values (%L, %L, %L, %L, %L, %L)', cb, 'sess-b', rid, 'yes', '2026-11-11', 'owner'), '42501') || E'\n';
  r := r || 'B: cannot create a restaurant under Ana''s couple: ' || pg_temp.expect_error(format('insert into public.restaurants (id, slug, source, created_by_couple, name) values (%L, %L, %L, %L, %L)', 'rest_evil', 'evil', 'user', ca, 'Evil'), '42501') || E'\n';
  r := r || format('B: cannot update/delete Ana''s rows (0 rows touched): %s%s', case when
      pg_temp.cnt(format('update public.wishlist_items set note = %L where couple_id = %L returning 1', 'pwned', ca)) = 0
      and pg_temp.cnt(format('update public.check_ins set dish_notes = %L where couple_id = %L returning 1', 'pwned', ca)) = 0
      and pg_temp.cnt(format('update public.guides set is_public = false where couple_id = %L returning 1', ca)) = 0
      and pg_temp.cnt(format('update public.couples set owner_name = %L where id = %L returning 1', 'pwned', ca)) = 0
      and pg_temp.cnt(format('delete from public.wishlist_items where couple_id = %L returning 1', ca)) = 0
      and pg_temp.cnt(format('delete from public.couples where id = %L returning 1', ca)) = 0
    then 'ok' else 'FAIL' end, E'\n');

  -- ===== anonymous visitor =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;

  r := r || 'anon: cannot read couples: ' || pg_temp.expect_error('select * from public.couples', '42501') || E'\n';
  r := r || 'anon: cannot read restaurants: ' || pg_temp.expect_error('select * from public.restaurants', '42501') || E'\n';
  r := r || 'anon: cannot read guides (even public ones): ' || pg_temp.expect_error('select * from public.guides', '42501') || E'\n';
  r := r || 'anon: cannot read check_ins: ' || pg_temp.expect_error('select * from public.check_ins', '42501') || E'\n';
  r := r || 'anon: cannot call create_couple: ' || pg_temp.expect_error('select public.create_couple(''a'', ''b'')', '42501') || E'\n';
  r := r || 'anon: cannot call get_or_create_guide: ' || pg_temp.expect_error('select public.get_or_create_guide()', '42501') || E'\n';
  r := r || 'anon: cannot reach the private helper schema: ' || pg_temp.expect_error('select private.owns_couple(gen_random_uuid())', '42501') || E'\n';
  r := r || 'anon: cannot call the platform rls helper: ' || pg_temp.expect_error('select public.rls_auto_enable()', '42501') || E'\n';

  -- ===== signed-in user cannot call internal functions =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', ua::text, true);
  set local role authenticated;
  r := r || 'authenticated: cannot call new_guide_slug: ' || pg_temp.expect_error('select public.new_guide_slug()', '42501') || E'\n';
  r := r || 'authenticated: cannot call handle_new_user: ' || pg_temp.expect_error('select public.handle_new_user()', '42501') || E'\n';
  r := r || 'authenticated: cannot call the platform rls helper: ' || pg_temp.expect_error('select public.rls_auto_enable()', '42501') || E'\n';
  r := r || 'authenticated: the old public.owns_couple endpoint is gone: ' || pg_temp.expect_error('select public.owns_couple(gen_random_uuid())', '42883') || E'\n';
  reset role;

  raise exception E'RLS_TEST_RESULTS\n%', r;
end
$$;
