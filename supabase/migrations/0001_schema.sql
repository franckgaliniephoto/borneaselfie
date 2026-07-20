-- ════════════════════════════════════════════════════════════════
-- Borne à Selfie · Franck G Photographie
-- Migration 0001 : schéma, fonctions, Row Level Security
-- À exécuter dans Supabase : SQL Editor > New query > coller > Run
-- ════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ── Profils administrateurs ─────────────────────────────────────
create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin')),
  display_name text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Vérifie que l'utilisateur connecté est un administrateur actif.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_profiles
    where user_id = auth.uid() and active
  );
$$;

-- ── Bornes ──────────────────────────────────────────────────────
create table if not exists public.booths (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  model text not null default 'SPHERIK',
  serial_or_internal_reference text,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Formules ────────────────────────────────────────────────────
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  booth_model text not null default 'SPHERIK',
  name text not null,
  description text,
  price_cents integer not null check (price_cents >= 0),
  print_count integer not null default 0 check (print_count >= 0),
  unlimited_photos boolean not null default true,
  gif_enabled boolean not null default true,
  boomerang_enabled boolean not null default true,
  video_enabled boolean not null default true,
  private_gallery_enabled boolean not null default true,
  custom_template_enabled boolean not null default true,
  email_sharing_enabled boolean not null default true,
  weekday_only boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Réservations ────────────────────────────────────────────────
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_number text not null unique,
  status text not null default 'pending'
    check (status in ('pending','to_check','validated','rejected','cancelled','completed','archived')),
  customer_last_name text not null,
  customer_first_name text not null,
  customer_address text not null,
  customer_postal_code text not null,
  customer_city text not null,
  customer_phone text not null,
  customer_email text not null,
  event_type text not null,
  event_type_other text,
  event_name text,
  guest_count integer,
  event_location_name text,
  event_address text,
  event_postal_code text,
  event_city text,
  event_start_at timestamptz,
  event_end_at timestamptz,
  rental_start_at timestamptz not null,
  rental_end_at timestamptz not null,
  delivery_required boolean not null default false,
  delivery_address text,
  delivery_instructions text,
  on_site_contact text,
  booth_id uuid references public.booths(id),
  package_id uuid references public.packages(id),
  print_count integer,
  base_price_cents integer not null default 0 check (base_price_cents >= 0),
  delivery_fee_cents integer not null default 0 check (delivery_fee_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  total_price_cents integer not null default 0 check (total_price_cents >= 0),
  deposit_amount_cents integer not null default 0 check (deposit_amount_cents >= 0),
  balance_amount_cents integer not null default 0 check (balance_amount_cents >= 0),
  security_deposit_amount_cents integer not null default 50000,
  public_notes text,
  internal_notes text,
  consent_privacy boolean not null default false,
  consent_marketing boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  validated_at timestamptz,
  rejected_at timestamptz,
  cancelled_at timestamptz,
  constraint rental_dates_ok check (rental_end_at >= rental_start_at),
  constraint balance_ok check (balance_amount_cents = total_price_cents - deposit_amount_cents)
);

-- Deux réservations VALIDÉES ne peuvent jamais se chevaucher sur la même borne
-- (garantie au niveau base de données, en plus des contrôles applicatifs).
alter table public.reservations
  add constraint no_double_booking
  exclude using gist (
    booth_id with =,
    tstzrange(rental_start_at, rental_end_at, '[]') with &&
  ) where (status = 'validated' and booth_id is not null);

create index if not exists idx_res_status on public.reservations (status);
create index if not exists idx_res_dates on public.reservations (rental_start_at, rental_end_at);
create index if not exists idx_res_booth on public.reservations (booth_id);
create index if not exists idx_res_email on public.reservations (customer_email);
create index if not exists idx_res_created on public.reservations (created_at desc);

-- ── Contrats ────────────────────────────────────────────────────
create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  contract_number text not null,
  storage_path text not null,
  file_name text not null,
  version integer not null default 1,
  generated_at timestamptz not null default now(),
  sent_at timestamptz,
  email_status text,
  checksum text,
  created_at timestamptz not null default now(),
  unique (reservation_id, version)
);

-- ── Journal des e-mails ─────────────────────────────────────────
create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid references public.reservations(id) on delete set null,
  contract_id uuid references public.contracts(id) on delete set null,
  email_type text not null,
  recipient text not null,
  provider_id text,
  status text not null,
  error_message text,
  attempt_count integer not null default 1,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_email_res on public.email_logs (reservation_id);

-- ── Historique des statuts ──────────────────────────────────────
create table if not exists public.reservation_status_history (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  previous_status text,
  new_status text not null,
  changed_by text,
  reason text,
  created_at timestamptz not null default now()
);
create index if not exists idx_hist_res on public.reservation_status_history (reservation_id);

-- ── Réglages (clé / valeur JSON) ────────────────────────────────
create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ── Anti-spam : trace minimale des envois publics ───────────────
create table if not exists public.rate_limits (
  id uuid primary key default gen_random_uuid(),
  ip text,
  email text,
  created_at timestamptz not null default now()
);
create index if not exists idx_rate_created on public.rate_limits (created_at);

-- ── Compteur des numéros de dossier (BS-AAAA-0001) ──────────────
create table if not exists public.reservation_counters (
  year integer primary key,
  last_value integer not null default 0
);

create or replace function public.next_reservation_number()
returns text
language plpgsql security definer set search_path = public as $$
declare
  y integer := extract(year from now() at time zone 'Europe/Paris')::integer;
  v integer;
begin
  insert into public.reservation_counters (year, last_value) values (y, 1)
  on conflict (year) do update set last_value = reservation_counters.last_value + 1
  returning last_value into v;
  return 'BS-' || y || '-' || lpad(v::text, 4, '0');
end;
$$;
-- Réservée au serveur (service_role) : jamais appelable par le public.
revoke all on function public.next_reservation_number() from public, anon, authenticated;
grant execute on function public.next_reservation_number() to service_role;

-- ── Disponibilité publique : uniquement les jours « Complet » ───
-- Renvoie les dates où TOUTES les bornes actives sont réservées
-- (réservations validées, battement inclus). Aucune donnée personnelle.
create or replace function public.get_full_days(p_from date, p_to date)
returns table(day date)
language sql stable security definer set search_path = public as $$
  with buffer as (
    select coalesce((value->>0)::numeric, 0) as hours
    from public.settings where key = 'buffer_hours'
  ),
  days as (
    select generate_series(p_from, least(p_to, p_from + interval '370 days'), interval '1 day')::date as day
  ),
  active_booths as (select count(*)::int as n from public.booths where active)
  select d.day
  from days d, active_booths ab
  where ab.n > 0
    and (
      select count(distinct r.booth_id)
      from public.reservations r
      where r.status = 'validated'
        and r.booth_id is not null
        and tstzrange(
              r.rental_start_at - make_interval(hours => coalesce((select hours from buffer), 0)::int),
              r.rental_end_at   + make_interval(hours => coalesce((select hours from buffer), 0)::int),
              '[]'
            )
            && tstzrange(
              (d.day::text || ' 00:00 Europe/Paris')::timestamptz,
              (d.day::text || ' 23:59 Europe/Paris')::timestamptz,
              '[]'
            )
    ) >= ab.n;
$$;
grant execute on function public.get_full_days(date, date) to anon, authenticated;

-- ── Conflits pour une borne (utilisé par la validation) ─────────
create or replace function public.booth_conflicts(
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
        ) && tstzrange(p_start, p_end, '[]');
$$;
revoke all on function public.booth_conflicts from public, anon;
grant execute on function public.booth_conflicts to authenticated, service_role;

-- ── Row Level Security ──────────────────────────────────────────
alter table public.admin_profiles enable row level security;
alter table public.booths enable row level security;
alter table public.packages enable row level security;
alter table public.reservations enable row level security;
alter table public.contracts enable row level security;
alter table public.email_logs enable row level security;
alter table public.reservation_status_history enable row level security;
alter table public.settings enable row level security;
alter table public.rate_limits enable row level security;
alter table public.reservation_counters enable row level security;

-- Le public (anon) ne lit QUE les formules actives (aucune donnée personnelle).
create policy "packages_public_read" on public.packages
  for select using (active = true or public.is_admin());

-- Les administrateurs gèrent tout ; personne d'autre n'accède à rien.
create policy "admin_profiles_self_read" on public.admin_profiles
  for select using (user_id = auth.uid());
create policy "booths_admin_all" on public.booths
  for all using (public.is_admin()) with check (public.is_admin());
create policy "packages_admin_write" on public.packages
  for insert with check (public.is_admin());
create policy "packages_admin_update" on public.packages
  for update using (public.is_admin()) with check (public.is_admin());
create policy "packages_admin_delete" on public.packages
  for delete using (public.is_admin());
create policy "reservations_admin_all" on public.reservations
  for all using (public.is_admin()) with check (public.is_admin());
create policy "contracts_admin_all" on public.contracts
  for all using (public.is_admin()) with check (public.is_admin());
create policy "email_logs_admin_all" on public.email_logs
  for all using (public.is_admin()) with check (public.is_admin());
create policy "history_admin_all" on public.reservation_status_history
  for all using (public.is_admin()) with check (public.is_admin());
create policy "settings_admin_all" on public.settings
  for all using (public.is_admin()) with check (public.is_admin());
-- rate_limits / reservation_counters : aucune policy => accès service_role uniquement.

-- ── Stockage privé des contrats ─────────────────────────────────
insert into storage.buckets (id, name, public)
values ('contracts', 'contracts', false)
on conflict (id) do nothing;

create policy "contracts_bucket_admin_read" on storage.objects
  for select using (bucket_id = 'contracts' and public.is_admin());
-- Écriture : uniquement le service_role (Edge Functions), aucune policy nécessaire.

-- ── Mise à jour automatique de updated_at ───────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger booths_touch before update on public.booths
  for each row execute function public.touch_updated_at();
create trigger packages_touch before update on public.packages
  for each row execute function public.touch_updated_at();
create trigger reservations_touch before update on public.reservations
  for each row execute function public.touch_updated_at();
