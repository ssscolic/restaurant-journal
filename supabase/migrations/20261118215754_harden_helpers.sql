-- TableMatch: tighten what the API exposes (phase B1, after the security advisor ran).
--
-- 1. `owns_couple` is only a helper for the row-level security policies. It lived in `public`,
--    which made it callable as an API endpoint (/rest/v1/rpc/owns_couple). It moves to a `private`
--    schema that the API does not expose.
-- 2. `rls_auto_enable` is a platform safety net (an event trigger that turns RLS on for every new
--    table in `public`). Event triggers don't need callers to hold EXECUTE, so nobody should.
-- 3. An index for the one foreign key that lacked one.
--
-- The remaining advisor notes are intentional: `get_or_create_guide` and `regenerate_guide_slug`
-- are the two functions the app calls, and they must run as their owner because clients are not
-- allowed to write a guide's secret slug directly.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.owns_couple(p_couple_id uuid) returns boolean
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
revoke execute on function private.owns_couple(uuid) from public, anon;
grant execute on function private.owns_couple(uuid) to authenticated;

-- Point every policy at the private helper (same rules, new location).
alter policy partners_select on public.partners using (private.owns_couple(couple_id));
alter policy partners_insert on public.partners with check (private.owns_couple(couple_id));
alter policy partners_update on public.partners
  using (private.owns_couple(couple_id)) with check (private.owns_couple(couple_id));

alter policy restaurants_select on public.restaurants
  using (source = 'seed' or private.owns_couple(created_by_couple));
alter policy restaurants_insert on public.restaurants
  with check (source = 'user' and private.owns_couple(created_by_couple));
alter policy restaurants_update on public.restaurants
  using (source = 'user' and private.owns_couple(created_by_couple))
  with check (source = 'user' and private.owns_couple(created_by_couple));
alter policy restaurants_delete on public.restaurants
  using (source = 'user' and private.owns_couple(created_by_couple));

alter policy wishlist_select on public.wishlist_items using (private.owns_couple(couple_id));
alter policy wishlist_insert on public.wishlist_items
  with check (
    private.owns_couple(couple_id)
    and exists (select 1 from public.restaurants r where r.id = restaurant_id)
  );
alter policy wishlist_update on public.wishlist_items
  using (private.owns_couple(couple_id)) with check (private.owns_couple(couple_id));
alter policy wishlist_delete on public.wishlist_items using (private.owns_couple(couple_id));

alter policy check_ins_select on public.check_ins using (private.owns_couple(couple_id));
alter policy check_ins_insert on public.check_ins
  with check (
    private.owns_couple(couple_id)
    and exists (select 1 from public.restaurants r where r.id = restaurant_id)
  );
alter policy check_ins_update on public.check_ins
  using (private.owns_couple(couple_id)) with check (private.owns_couple(couple_id));

alter policy guides_select on public.guides using (private.owns_couple(couple_id));
alter policy guides_update on public.guides
  using (private.owns_couple(couple_id)) with check (private.owns_couple(couple_id));

drop function public.owns_couple(uuid);

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

create index partners_user_idx on public.partners (user_id);
