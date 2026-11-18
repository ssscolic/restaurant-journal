-- TableMatch: tables for the owner's data (phase B1).
-- Decision sessions, partner links and analytics events arrive in later migrations.
--
-- Conventions:
--  * Every table has row-level security (RLS) switched on in the next migration.
--  * Limits that the app also enforces (note lengths, amounts, tags) are repeated here
--    as CHECK constraints, so a bug or a hand-made request can't store bad data.

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (length(display_name) <= 60),
  locale       text not null default 'en' check (locale in ('en', 'sr-Latn')),
  created_at   timestamptz not null default now()
);

-- One couple per signed-in owner.
create table public.couples (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null unique references auth.users (id) on delete cascade,
  owner_name     text not null check (length(btrim(owner_name)) between 1 and 60),
  monthly_budget integer check (monthly_budget is null or monthly_budget between 1 and 100000000),
  currency       text not null default 'RSD' check (currency = 'RSD'),
  created_at     timestamptz not null default now()
);

-- The partner never has an account. `rotation` will invalidate old partner links
-- (the link itself is derived on the server and is never stored here).
create table public.partners (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null unique references public.couples (id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 60),
  rotation     integer not null default 0 check (rotation >= 0),
  user_id      uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Restaurants: the curated list ('seed') and places couples add themselves ('user')
-- ---------------------------------------------------------------------------

create table public.restaurants (
  id                text primary key,
  slug              text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  source            text not null check (source in ('seed', 'user')),
  created_by_couple uuid references public.couples (id) on delete cascade,
  name              text not null check (length(btrim(name)) between 1 and 120),
  neighborhood      text not null default '' check (length(neighborhood) <= 120),
  cuisine           text not null default '' check (length(cuisine) <= 120),
  price_level       smallint check (price_level between 1 and 3),
  tags              text[] not null default '{}',
  address           text not null default '' check (length(address) <= 200),
  lat               double precision check (lat between -90 and 90),
  lng               double precision check (lng between -180 and 180),
  maps_url          text check (maps_url is null or maps_url ~* '^https?://'),
  instagram_url     text check (instagram_url is null or instagram_url ~* '^https?://'),
  created_at        timestamptz not null default now(),
  -- Curated places belong to nobody; a couple's own places always have an owner.
  check ((source = 'seed') = (created_by_couple is null))
);

create unique index restaurants_seed_slug_idx on public.restaurants (slug) where source = 'seed';
create unique index restaurants_user_slug_idx on public.restaurants (created_by_couple, slug) where source = 'user';

-- ---------------------------------------------------------------------------
-- The couple's lists
-- ---------------------------------------------------------------------------

create table public.wishlist_items (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references public.couples (id) on delete cascade,
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  note          text not null default '' check (length(note) <= 280),
  source_url    text check (source_url is null or source_url ~* '^https?://'),
  added_by      text not null check (added_by in ('owner', 'partner')),
  created_at    timestamptz not null default now(),
  unique (couple_id, restaurant_id)
);
create index wishlist_items_restaurant_idx on public.wishlist_items (restaurant_id);

-- One check-in per decided session. A null verdict means "we didn't go".
-- `session_id` is plain text for now; it becomes a foreign key to the sessions
-- table when sessions move to the server.
create table public.check_ins (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references public.couples (id) on delete cascade,
  session_id    text not null unique,
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  verdict       text check (verdict in ('yes', 'occasion', 'no')),
  dish_notes    text not null default '' check (length(dish_notes) <= 280),
  amount_spent  integer check (amount_spent between 0 and 1000000),
  occasion_tags text[] not null default '{}'
                check (occasion_tags <@ array['parents', 'impressive', 'cheap-late', 'worth-the-wait']::text[]),
  visited_on    date not null,
  actor         text not null check (actor in ('owner', 'partner')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- Occasions only make sense for places you would go back to.
  check (verdict in ('yes', 'occasion') or occasion_tags = '{}')
);
create index check_ins_couple_idx on public.check_ins (couple_id, visited_on desc);
create index check_ins_restaurant_idx on public.check_ins (restaurant_id);

-- The shareable city guide settings. `slug` is the secret in the public link.
create table public.guides (
  couple_id       uuid primary key references public.couples (id) on delete cascade,
  slug            text not null unique check (slug ~ '^[a-hj-km-np-z2-9]{10}$'),
  title           text check (title is null or length(btrim(title)) between 1 and 60),
  is_public       boolean not null default false,
  show_dish_notes boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create function public.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end
$$;

create trigger check_ins_touch before update on public.check_ins
  for each row execute function public.touch_updated_at();
create trigger guides_touch before update on public.guides
  for each row execute function public.touch_updated_at();

-- A profile row appears when someone signs up. The display name comes from the
-- sign-in provider (e.g. Google) or, failing that, from the start of their email.
create function public.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(
      coalesce(
        nullif(new.raw_user_meta_data ->> 'full_name', ''),
        initcap(split_part(split_part(coalesce(new.email, ''), '@', 1), '.', 1))
      ),
      60
    )
  )
  on conflict (id) do nothing;
  return new;
end
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
