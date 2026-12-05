-- ModelMotion privacy-conscious analytics and admin access
-- Run this entire script in Supabase -> SQL Editor.
--
-- After it runs, replace the email in the final INSERT with the email
-- address of your own ModelMotion account. Only that account is granted
-- access to the Admin Dashboard.

create table if not exists public.mm_analytics_events (
  id bigint generated always as identity primary key,
  event_name text not null check (event_name in (
    'session_start',
    'page_view',
    'viewer_open',
    'viewer_exit',
    'viewer_feature',
    'signup_completed',
    'session_end'
  )),
  visitor_id uuid not null,
  session_id uuid not null,
  page text,
  model_id text,
  feature text,
  duration_seconds integer check (duration_seconds is null or duration_seconds between 0 and 86400),
  is_registered boolean not null default false,
  created_at timestamptz not null default now(),
  constraint mm_analytics_page_check check (
    page is null or page in ('explore','library','viewer','account','admin')
  ),
  constraint mm_analytics_model_length check (model_id is null or length(model_id) <= 100),
  constraint mm_analytics_feature_length check (feature is null or length(feature) <= 60)
);

create index if not exists mm_analytics_created_at_idx
  on public.mm_analytics_events (created_at desc);
create index if not exists mm_analytics_event_created_idx
  on public.mm_analytics_events (event_name, created_at desc);
create index if not exists mm_analytics_visitor_idx
  on public.mm_analytics_events (visitor_id, created_at desc);
create index if not exists mm_analytics_session_idx
  on public.mm_analytics_events (session_id, created_at desc);

alter table public.mm_analytics_events enable row level security;

drop policy if exists "Allow anonymous analytics event inserts" on public.mm_analytics_events;
create policy "Allow anonymous analytics event inserts"
  on public.mm_analytics_events
  for insert
  to anon, authenticated
  with check (
    event_name in ('session_start','page_view','viewer_open','viewer_exit','viewer_feature','signup_completed','session_end')
    and visitor_id is not null
    and session_id is not null
    and (page is null or page in ('explore','library','viewer','account','admin'))
    and (duration_seconds is null or duration_seconds between 0 and 86400)
    and (model_id is null or length(model_id) <= 100)
    and (feature is null or length(feature) <= 60)
  );

grant insert (event_name, visitor_id, session_id, page, model_id, feature, duration_seconds, is_registered)
  on public.mm_analytics_events to anon, authenticated;
grant usage, select on sequence public.mm_analytics_events_id_seq to anon, authenticated;

create table if not exists public.mm_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.mm_admins enable row level security;

drop policy if exists "Admins can read their own membership" on public.mm_admins;
create policy "Admins can read their own membership"
  on public.mm_admins
  for select
  to authenticated
  using (user_id = auth.uid());

grant select on public.mm_admins to authenticated;

create or replace function public.mm_admin_analytics_summary(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_since timestamptz;
  v_result jsonb;
begin
  if not exists (
    select 1
    from public.mm_admins a
    where a.user_id = auth.uid()
  ) then
    raise exception 'Not authorised to view ModelMotion analytics';
  end if;

  v_since := pg_catalog.now() - pg_catalog.make_interval(days => greatest(1, least(coalesce(p_days, 30), 90)));

  select pg_catalog.jsonb_build_object(
    'period_days', greatest(1, least(coalesce(p_days, 30), 90)),
    'metrics', pg_catalog.jsonb_build_object(
      'total_accounts', (
        select count(*) from auth.users
      ),
      'explore_visitors', (
        select count(distinct e.visitor_id)
        from public.mm_analytics_events e
        where e.event_name = 'page_view' and e.page = 'explore' and e.created_at >= v_since
      ),
      'viewer_opens', (
        select count(*)
        from public.mm_analytics_events e
        where e.event_name = 'viewer_open' and e.created_at >= v_since
      ),
      'registrations', (
        select count(*)
        from auth.users u
        where u.created_at >= v_since
      ),
      'avg_viewer_seconds', coalesce((
        select pg_catalog.round(pg_catalog.avg(e.duration_seconds))::integer
        from public.mm_analytics_events e
        where e.event_name = 'viewer_exit' and e.duration_seconds is not null and e.created_at >= v_since
      ), 0),
      'unregistered_sessions', (
        select count(distinct s.session_id)
        from public.mm_analytics_events s
        where s.event_name = 'session_start'
          and s.created_at >= v_since
          and s.is_registered = false
          and not exists (
            select 1 from public.mm_analytics_events r
            where r.session_id = s.session_id
              and r.event_name = 'signup_completed'
          )
          and not exists (
            select 1 from public.mm_analytics_events a
            where a.session_id = s.session_id
              and a.is_registered = true
          )
      )
    ),
    'daily', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'date', d.day,
          'visitors', d.visitors,
          'viewer_opens', d.viewer_opens,
          'registrations', d.registrations
        ) order by d.day
      )
      from (
        select
          combined.day,
          pg_catalog.max(combined.visitors) as visitors,
          pg_catalog.max(combined.viewer_opens) as viewer_opens,
          pg_catalog.max(combined.registrations) as registrations
        from (
          select
            pg_catalog.date_trunc('day', e.created_at)::date as day,
            count(distinct e.visitor_id) filter (where e.event_name = 'page_view' and e.page <> 'admin') as visitors,
            count(*) filter (where e.event_name = 'viewer_open') as viewer_opens,
            0::bigint as registrations
          from public.mm_analytics_events e
          where e.created_at >= v_since
          group by pg_catalog.date_trunc('day', e.created_at)::date

          union all

          select
            pg_catalog.date_trunc('day', u.created_at)::date as day,
            0::bigint as visitors,
            0::bigint as viewer_opens,
            count(*) as registrations
          from auth.users u
          where u.created_at >= v_since
          group by pg_catalog.date_trunc('day', u.created_at)::date
        ) combined
        group by combined.day
      ) d
    ), '[]'::jsonb),
    'top_models', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('model_id', m.model_id, 'views', m.views)
        order by m.views desc
      )
      from (
        select e.model_id, count(*) as views
        from public.mm_analytics_events e
        where e.event_name = 'viewer_open'
          and e.model_id is not null
          and e.created_at >= v_since
        group by e.model_id
        order by count(*) desc
        limit 8
      ) m
    ), '[]'::jsonb),
    'feature_usage', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('feature', f.feature, 'uses', f.uses)
        order by f.uses desc
      )
      from (
        select e.feature, count(*) as uses
        from public.mm_analytics_events e
        where e.event_name = 'viewer_feature'
          and e.feature is not null
          and e.created_at >= v_since
        group by e.feature
        order by count(*) desc
        limit 12
      ) f
    ), '[]'::jsonb),
    'recent_activity', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'event_name', recent.event_name,
          'page', recent.page,
          'model_id', recent.model_id,
          'feature', recent.feature,
          'duration_seconds', recent.duration_seconds,
          'created_at', recent.created_at
        ) order by recent.created_at desc
      )
      from (
        select e.event_name, e.page, e.model_id, e.feature, e.duration_seconds, e.created_at
        from public.mm_analytics_events e
        where e.created_at >= v_since
        order by e.created_at desc
        limit 20
      ) recent
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.mm_admin_analytics_summary(integer) from public;
grant execute on function public.mm_admin_analytics_summary(integer) to authenticated;

-- Grant admin access to your own account only.
-- Replace the email below with the email used for your ModelMotion account.
insert into public.mm_admins (user_id)
select id
from auth.users
where lower(email) = lower('YOUR_ACCOUNT_EMAIL')
on conflict (user_id) do nothing;
