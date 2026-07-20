-- 0003 · Blocage de bornes à des dates précises (entretien, congés, usage perso)
-- À exécuter dans Supabase -> SQL Editor (comme les fichiers 0001 et 0002).

create table if not exists public.booth_blocks (
  id uuid primary key default gen_random_uuid(),
  booth_id uuid not null references public.booths(id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz not null,
  reason text,
  created_by text,
  created_at timestamptz not null default now(),
  constraint block_dates_ok check (end_at >= start_at)
);
create index if not exists booth_blocks_booth_idx on public.booth_blocks (booth_id, start_at);

alter table public.booth_blocks enable row level security;
drop policy if exists "admin gère les blocages" on public.booth_blocks;
create policy "admin gère les blocages" on public.booth_blocks
  for all using (public.is_admin()) with check (public.is_admin());

-- « Complet » public : toutes les bornes actives prises par une réservation
-- validée OU un blocage.
drop function if exists public.get_full_days(date, date);
create function public.get_full_days(p_from date, p_to date)
returns table(day date)
language sql stable security definer set search_path = public as $$
  with buffer as (
    select coalesce((value->>0)::numeric, 0)::int as hours
    from public.settings where key = 'buffer_hours'
  ),
  days as (
    select generate_series(p_from, least(p_to, p_from + interval '370 days'), interval '1 day')::date as day
  ),
  active_booths as (select count(*)::int as n from public.booths where active),
  occupations as (
    select r.booth_id,
           r.rental_start_at - make_interval(hours => coalesce((select hours from buffer), 0)) as s,
           r.rental_end_at   + make_interval(hours => coalesce((select hours from buffer), 0)) as e
    from public.reservations r
    where r.status = 'validated' and r.booth_id is not null
    union all
    select b.booth_id, b.start_at, b.end_at
    from public.booth_blocks b
  )
  select d.day
  from days d, active_booths ab
  where ab.n > 0
    and (
      select count(distinct o.booth_id)
      from occupations o
      where tstzrange(o.s, o.e, '[]')
        && tstzrange(
             (d.day::text || ' 00:00 Europe/Paris')::timestamptz,
             (d.day::text || ' 23:59 Europe/Paris')::timestamptz,
             '[]'
           )
    ) >= ab.n;
$$;
grant execute on function public.get_full_days(date, date) to anon, authenticated;

-- Conflits d'une borne : réservations validées ET blocages.
drop function if exists public.booth_conflicts(uuid, timestamptz, timestamptz, uuid);
create function public.booth_conflicts(
  p_booth uuid, p_start timestamptz, p_end timestamptz, p_exclude uuid default null
)
returns table(reservation_number text, rental_start_at timestamptz, rental_end_at timestamptz)
language sql stable security definer set search_path = public as $$
  with buffer as (
    select coalesce((value->>0)::numeric, 0)::int as hours
    from public.settings where key = 'buffer_hours'
  )
  select r.reservation_number, r.rental_start_at, r.rental_end_at
  from public.reservations r
  where r.status = 'validated'
    and r.booth_id = p_booth
    and (p_exclude is null or r.id <> p_exclude)
    and tstzrange(
          r.rental_start_at - make_interval(hours => coalesce((select hours from buffer), 0)),
          r.rental_end_at   + make_interval(hours => coalesce((select hours from buffer), 0)),
          '[]'
        ) && tstzrange(p_start, p_end, '[]')
  union all
  select coalesce('Blocage — ' || b.reason, 'Blocage'), b.start_at, b.end_at
  from public.booth_blocks b
  where b.booth_id = p_booth
    and tstzrange(b.start_at, b.end_at, '[]') && tstzrange(p_start, p_end, '[]');
$$;
revoke all on function public.booth_conflicts from public, anon;
grant execute on function public.booth_conflicts to authenticated, service_role;
