-- TableMatch: who can do what (phase B1).
--
-- Model: only a signed-in owner (role `authenticated`) touches data, and only their own
-- couple's rows. The anonymous role gets nothing at all. Anything the partner or the
-- public needs goes through server functions that use the service role (later phases).
--
-- Two layers, both required:
--  1. GRANTs say which columns a role may touch (so nobody can e.g. move a row to another couple
--     or choose their own guide slug).
--  2. RLS policies say which ROWS a role may touch.

-- ---------------------------------------------------------------------------
-- Start from nothing. New tables and functions in `public` are not reachable
-- through the API unless a migration grants access explicitly.
-- ---------------------------------------------------------------------------

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

revoke all on table
  public.profiles, public.couples, public.partners, public.restaurants,
  public.wishlist_items, public.check_ins, public.guides
from anon, authenticated;

-- Trigger functions are never called through the API.
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Column-level grants (authenticated only)
-- ---------------------------------------------------------------------------

grant select on public.profiles to authenticated;
grant update (display_name, locale) on public.profiles to authenticated;

grant select, delete on public.couples to authenticated;
grant insert (owner_id, owner_name, monthly_budget) on public.couples to authenticated;
grant update (owner_name, monthly_budget) on public.couples to authenticated;

grant select on public.partners to authenticated;
grant insert (couple_id, display_name) on public.partners to authenticated;
grant update (display_name) on public.partners to authenticated;

grant select, delete on public.restaurants to authenticated;
grant insert (id, slug, source, created_by_couple, name, neighborhood, cuisine, price_level,
              tags, address, lat, lng, maps_url, instagram_url)
  on public.restaurants to authenticated;
grant update (name, neighborhood, cuisine, price_level, tags, address, maps_url, instagram_url)
  on public.restaurants to authenticated;

grant select, delete on public.wishlist_items to authenticated;
grant insert (couple_id, restaurant_id, note, source_url, added_by) on public.wishlist_items to authenticated;
grant update (note) on public.wishlist_items to authenticated;

grant select on public.check_ins to authenticated;
grant insert (couple_id, session_id, restaurant_id, verdict, dish_notes, amount_spent,
              occasion_tags, visited_on, actor)
  on public.check_ins to authenticated;
grant update (verdict, dish_notes, amount_spent, occasion_tags) on public.check_ins to authenticated;

-- Guides are created and re-keyed only through the functions below.
grant select on public.guides to authenticated;
grant update (title, is_public, show_dish_notes) on public.guides to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles       enable row level security;
alter table public.couples        enable row level security;
alter table public.partners       enable row level security;
alter table public.restaurants    enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.check_ins      enable row level security;
alter table public.guides         enable row level security;

-- "Is this couple mine?" Runs as its owner so it can read `couples` without
-- recursing into that table's own policies.
create function public.owns_couple(p_couple_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.couples c
    where c.id = p_couple_id and c.owner_id = (select auth.uid())
  )
$$;
revoke execute on function public.owns_couple(uuid) from public, anon;
grant execute on function public.owns_couple(uuid) to authenticated;

-- profiles: my own
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- couples: my own
create policy couples_select on public.couples for select to authenticated
  using (owner_id = (select auth.uid()));
create policy couples_insert on public.couples for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy couples_update on public.couples for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy couples_delete on public.couples for delete to authenticated
  using (owner_id = (select auth.uid()));

-- partners: my couple's
create policy partners_select on public.partners for select to authenticated
  using (public.owns_couple(couple_id));
create policy partners_insert on public.partners for insert to authenticated
  with check (public.owns_couple(couple_id));
create policy partners_update on public.partners for update to authenticated
  using (public.owns_couple(couple_id)) with check (public.owns_couple(couple_id));

-- restaurants: the curated list is readable by every signed-in owner; places a couple added
-- are visible to and editable by that couple only.
create policy restaurants_select on public.restaurants for select to authenticated
  using (source = 'seed' or public.owns_couple(created_by_couple));
create policy restaurants_insert on public.restaurants for insert to authenticated
  with check (source = 'user' and public.owns_couple(created_by_couple));
create policy restaurants_update on public.restaurants for update to authenticated
  using (source = 'user' and public.owns_couple(created_by_couple))
  with check (source = 'user' and public.owns_couple(created_by_couple));
create policy restaurants_delete on public.restaurants for delete to authenticated
  using (source = 'user' and public.owns_couple(created_by_couple));

-- wishlist_items: my couple's. A new item may only point at a restaurant I can see
-- (the sub-select is itself filtered by the restaurants policy).
create policy wishlist_select on public.wishlist_items for select to authenticated
  using (public.owns_couple(couple_id));
create policy wishlist_insert on public.wishlist_items for insert to authenticated
  with check (
    public.owns_couple(couple_id)
    and exists (select 1 from public.restaurants r where r.id = restaurant_id)
  );
create policy wishlist_update on public.wishlist_items for update to authenticated
  using (public.owns_couple(couple_id)) with check (public.owns_couple(couple_id));
create policy wishlist_delete on public.wishlist_items for delete to authenticated
  using (public.owns_couple(couple_id));

-- check_ins: my couple's, same restaurant rule. No delete: the log is a record.
create policy check_ins_select on public.check_ins for select to authenticated
  using (public.owns_couple(couple_id));
create policy check_ins_insert on public.check_ins for insert to authenticated
  with check (
    public.owns_couple(couple_id)
    and exists (select 1 from public.restaurants r where r.id = restaurant_id)
  );
create policy check_ins_update on public.check_ins for update to authenticated
  using (public.owns_couple(couple_id)) with check (public.owns_couple(couple_id));

-- guides: my couple's. (Public visitors will be served by a server function, never by this table.)
create policy guides_select on public.guides for select to authenticated
  using (public.owns_couple(couple_id));
create policy guides_update on public.guides for update to authenticated
  using (public.owns_couple(couple_id)) with check (public.owns_couple(couple_id));

-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------

-- Creates my couple and its partner together, or neither. Runs with my own permissions,
-- so the policies above apply; a second call fails on the one-couple-per-owner rule.
create function public.create_couple(p_owner_name text, p_partner_name text) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_couple uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  insert into public.couples (owner_id, owner_name)
  values ((select auth.uid()), btrim(p_owner_name))
  returning id into v_couple;

  insert into public.partners (couple_id, display_name)
  values (v_couple, btrim(p_partner_name));

  return v_couple;
end
$$;
revoke execute on function public.create_couple(text, text) from public, anon;
grant execute on function public.create_couple(text, text) to authenticated;

-- A new unguessable guide slug: 10 characters from an alphabet without look-alikes
-- (no i, l, o, 0, 1), taken from a random UUID. The UUID's fixed version and variant
-- bytes (indexes 6 and 8) are skipped so every character is fully random.
-- Internal: not callable through the API.
create function public.new_guide_slug() returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  positions constant int[] := array[0, 1, 2, 3, 4, 5, 7, 9, 10, 11];
  raw bytea;
  candidate text;
  pos int;
begin
  loop
    raw := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    candidate := '';
    foreach pos in array positions loop
      candidate := candidate || substr(alphabet, 1 + (get_byte(raw, pos) % 31), 1);
    end loop;
    exit when not exists (select 1 from public.guides g where g.slug = candidate);
  end loop;
  return candidate;
end
$$;
revoke execute on function public.new_guide_slug() from public, anon, authenticated;

-- My couple's guide, created (private) the first time it is needed.
create function public.get_or_create_guide() returns public.guides
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_couple uuid;
  v_guide public.guides;
begin
  select c.id into v_couple from public.couples c where c.owner_id = (select auth.uid());
  if v_couple is null then
    raise exception 'no couple for this user' using errcode = 'P0002';
  end if;

  select * into v_guide from public.guides g where g.couple_id = v_couple;
  if found then
    return v_guide;
  end if;

  insert into public.guides (couple_id, slug) values (v_couple, public.new_guide_slug())
  on conflict (couple_id) do nothing;

  select * into v_guide from public.guides g where g.couple_id = v_couple;
  return v_guide;
end
$$;
revoke execute on function public.get_or_create_guide() from public, anon;
grant execute on function public.get_or_create_guide() to authenticated;

-- Replaces my guide's link; the old one stops working.
create function public.regenerate_guide_slug() returns public.guides
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guide public.guides;
begin
  update public.guides g
  set slug = public.new_guide_slug()
  where g.couple_id = (select c.id from public.couples c where c.owner_id = (select auth.uid()))
  returning * into v_guide;

  if not found then
    raise exception 'no guide for this user' using errcode = 'P0002';
  end if;
  return v_guide;
end
$$;
revoke execute on function public.regenerate_guide_slug() from public, anon;
grant execute on function public.regenerate_guide_slug() to authenticated;
