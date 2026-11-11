-- Analytics for TableMatch: the events table and the views that answer
--   "how many couples use it each week?" and "how often does a session end in a decision?".
--
-- Run this on the Supabase Postgres database once the backend is connected.
-- The definitions are identical to src/lib/metrics.ts (which is what the admin
-- page uses today); keep the two in step. Weeks run Monday to Sunday in Belgrade time.
--
-- Privacy: events hold no names, emails, amounts or notes. `couple_id` is an
-- internal id and `props` carries only ids and counts (see src/data/local for the exact props).

create table if not exists events (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (name in (
                'session_started', 'partner_joined', 'overlap_found', 'session_decided',
                'check_in_completed', 'guide_shared', 'guide_viewed')),
  couple_id   uuid,
  actor       text not null check (actor in ('owner', 'partner', 'visitor')),
  props       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists events_name_created_idx on events (name, created_at);
create index if not exists events_couple_created_idx on events (couple_id, created_at);
create index if not exists events_session_idx on events ((props ->> 'sessionId'));

-- Events are written by the server and read by admins only. With RLS on and no
-- policies, only the service role can touch the table; expose reads to admins
-- through a security-definer function or a policy that checks an admin role.
alter table events enable row level security;

-- The Monday (as a date) of the Belgrade week containing a moment.
create or replace function belgrade_week(ts timestamptz) returns date
language sql stable as $$
  select date_trunc('week', ts at time zone 'Europe/Belgrade')::date
$$;

-- One row per session: when it started, whether and when it was decided, and
-- which steps it reached. Decisions are credited to the week the session STARTED.
create or replace view session_outcomes as
select
  s.session_id,
  s.couple_id,
  s.started_at,
  belgrade_week(s.started_at)          as week,
  d.decided_at,
  (j.session_id is not null)           as partner_joined,
  (o.session_id is not null)           as overlap_found
from (
  select props ->> 'sessionId'                              as session_id,
         (array_agg(couple_id order by created_at))[1]      as couple_id,
         min(created_at)                                    as started_at
  from events
  where name = 'session_started' and coalesce(props ->> 'sessionId', '') <> ''
  group by 1
) s
left join (
  select props ->> 'sessionId' as session_id, min(created_at) as decided_at
  from events where name = 'session_decided' group by 1
) d on d.session_id = s.session_id
left join (
  select distinct props ->> 'sessionId' as session_id from events where name = 'partner_joined'
) j on j.session_id = s.session_id
left join (
  select distinct props ->> 'sessionId' as session_id from events where name = 'overlap_found'
) o on o.session_id = s.session_id;

-- The headline numbers, one row per week that has any events.
--   active_couples   owner or partner did anything that week (visitors never count)
--   sessions_*       cohort of sessions that STARTED that week
--   decision_rate    sessions_decided / sessions_started, in percent
--   check_ins, guide_shared, guide_views   counted in the week they happened
create or replace view weekly_metrics as
with weeks as (
  select distinct belgrade_week(created_at) as week from events
),
active as (
  select belgrade_week(created_at) as week, count(distinct couple_id) as active_couples
  from events
  where actor <> 'visitor' and couple_id is not null
  group by 1
),
cohort as (
  select week,
         count(*)                                as sessions_started,
         count(decided_at)                       as sessions_decided,
         count(*) filter (where partner_joined)  as partner_joined,
         count(*) filter (where overlap_found)   as overlap_found
  from session_outcomes
  group by 1
),
other as (
  select belgrade_week(created_at) as week,
         count(*) filter (where name = 'check_in_completed') as check_ins,
         count(*) filter (where name = 'guide_shared')       as guide_shared,
         count(*) filter (where name = 'guide_viewed')       as guide_views
  from events
  group by 1
)
select
  w.week,
  coalesce(a.active_couples, 0)   as active_couples,
  coalesce(c.sessions_started, 0) as sessions_started,
  coalesce(c.sessions_decided, 0) as sessions_decided,
  case when c.sessions_started > 0
       then round(100.0 * c.sessions_decided / c.sessions_started, 1) end as decision_rate_pct,
  coalesce(c.partner_joined, 0)   as partner_joined,
  coalesce(c.overlap_found, 0)    as overlap_found,
  coalesce(o.check_ins, 0)        as check_ins,
  coalesce(o.guide_shared, 0)     as guide_shared,
  coalesce(o.guide_views, 0)      as guide_views
from weeks w
left join active a on a.week = w.week
left join cohort c on c.week = w.week
left join other  o on o.week = w.week
order by w.week desc;

-- How fast couples decide (the product goal is under 60 seconds), over all decided
-- sessions. Filter session_outcomes by week to look at a period.
create or replace view decision_speed as
select
  percentile_cont(0.5) within group (
    order by greatest(0, extract(epoch from (decided_at - started_at)))
  ) as median_seconds,
  round(100.0 * count(*) filter (where decided_at - started_at <= interval '60 seconds')
        / nullif(count(*), 0), 1) as decided_within_60s_pct
from session_outcomes
where decided_at is not null;
