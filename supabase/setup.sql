-- =====================================================================
--  ClearView Pressure Washing — Supabase database setup
--  HOW TO USE: Supabase dashboard → SQL Editor → New query →
--  paste this whole file → click "Run". Safe to run again.
-- =====================================================================

-- ---------- 1. SETTINGS (one row) -----------------------------------
create table if not exists public.settings (
  id              int primary key default 1 check (id = 1),
  working_days    int[]   not null default '{1,2,3,4,5,6}',  -- 0=Sun … 6=Sat
  start_time      time    not null default '08:00',
  end_time        time    not null default '17:00',
  slot_minutes    int     not null default 150 check (slot_minutes between 30 and 600),
  jobs_per_slot   int     not null default 1   check (jobs_per_slot between 1 and 20),
  booking_mode    text    not null default 'instant' check (booking_mode in ('instant','approval')),
  min_notice_hours int    not null default 12  check (min_notice_hours between 0 and 336),
  max_days_ahead  int     not null default 60  check (max_days_ahead between 1 and 365),
  timezone        text    not null default 'America/New_York',
  owner_email     text,
  updated_at      timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ---------- 2. SERVICES & PRICES ------------------------------------
create table if not exists public.services (
  id      text primary key,
  name    text not null,
  kind    text not null check (kind in ('service','package','addon')),
  price   numeric(10,2) not null check (price >= 0),
  unit    text not null default '',
  active  boolean not null default true,
  sort    int not null default 0
);
insert into public.services (id, name, kind, price, unit, sort) values
  ('house',     'House Washing',            'service', 249, '', 1),
  ('roof',      'Roof Cleaning',            'service', 449, '', 2),
  ('driveway',  'Driveway & Concrete',      'service', 149, '', 3),
  ('deck',      'Deck & Fence',             'service', 199, '', 4),
  ('patio',     'Patio & Pavers',           'service', 149, '', 5),
  ('gutter',    'Gutter Cleaning',          'service', 129, '', 6),
  ('curb',      'Curb Appeal Package',      'package', 399, '', 10),
  ('full',      'Full Exterior Package',    'package', 799, '', 11),
  ('seasonal',  'Seasonal Plan',            'package', 219, '/visit', 12),
  ('window',    'Window Cleaning',          'addon',   149, '', 20),
  ('pool',      'Pool Deck Cleaning',       'addon',   149, '', 21),
  ('rust',      'Rust & Oil Stain Removal', 'addon',    99, '', 22),
  ('furniture', 'Outdoor Furniture',        'addon',    79, '', 23),
  ('solar',     'Solar Panel Cleaning',     'addon',   129, '', 24),
  ('playset',   'Play Set Cleaning',        'addon',    79, '', 25)
on conflict (id) do nothing;

-- ---------- 3. BLOCKED DATES (holidays / days off) -------------------
create table if not exists public.blocked_dates (
  day    date primary key,
  reason text default ''
);
insert into public.blocked_dates (day, reason) values
  ('2026-12-25','Christmas'), ('2027-01-01','New Year''s Day')
on conflict (day) do nothing;

-- ---------- 4. BOOKINGS ---------------------------------------------
create sequence if not exists public.booking_ref_seq start 10481;

create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  ref           text unique not null default ('CV-' || nextval('public.booking_ref_seq')),
  created_at    timestamptz not null default now(),
  booking_date  date not null,
  slot_time     time not null,
  services      jsonb not null default '[]',      -- [{id,name,price,unit}]
  est_total     numeric(10,2) not null default 0,
  home_size     text default '',
  name          text not null,
  phone         text not null,
  email         text not null,
  address       text not null,
  notes         text default '',
  sms_reminder  boolean not null default true,
  photos        text[] not null default '{}',      -- paths in "booking-uploads" bucket
  status        text not null default 'pending'
                check (status in ('pending','confirmed','completed','cancelled'))
);
create index if not exists bookings_slot_idx on public.bookings (booking_date, slot_time);

-- ---------- 5. QUOTE REQUESTS ---------------------------------------
create table if not exists public.quote_requests (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  name         text not null,
  phone        text not null,
  email        text not null,
  address      text default '',
  services     text[] not null default '{}',
  message      text default '',
  contact_pref text default '',
  photos       text[] not null default '{}',
  status       text not null default 'new' check (status in ('new','done'))
);

-- ---------- 6. WEBSITE PHOTOS (photo manager) ------------------------
create table if not exists public.site_photos (
  slot       text primary key,         -- e.g. 'hero', 'card-house'
  url        text not null,
  updated_at timestamptz not null default now()
);

-- ---------- 7. ADMINS -----------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- 8. BOOKING FUNCTION (stops double bookings) ---------------
-- Only the website's server (service role) may call this.
create or replace function public.create_booking(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s        public.settings;
  d        date := (p->>'booking_date')::date;
  t        time := (p->>'slot_time')::time;
  taken    int;
  new_row  public.bookings;
  st       text;
begin
  select * into s from public.settings where id = 1;

  if not (extract(dow from d)::int = any (s.working_days)) then
    raise exception 'DAY_CLOSED';
  end if;
  if exists (select 1 from public.blocked_dates where day = d) then
    raise exception 'DAY_BLOCKED';
  end if;
  if t < s.start_time or t >= s.end_time
     or (extract(epoch from (t - s.start_time))::int / 60) % s.slot_minutes <> 0 then
    raise exception 'BAD_SLOT';
  end if;

  -- lock this date+time so two people can't grab it at the same moment
  perform pg_advisory_xact_lock(hashtext(d::text || ' ' || t::text));

  select count(*) into taken from public.bookings
   where booking_date = d and slot_time = t and status in ('pending','confirmed');
  if taken >= s.jobs_per_slot then
    raise exception 'SLOT_TAKEN';
  end if;

  st := case when s.booking_mode = 'instant' then 'confirmed' else 'pending' end;

  insert into public.bookings
    (booking_date, slot_time, services, est_total, home_size, name, phone, email,
     address, notes, sms_reminder, photos, status)
  values
    (d, t, coalesce(p->'services','[]'::jsonb), coalesce((p->>'est_total')::numeric,0),
     coalesce(p->>'home_size',''), p->>'name', p->>'phone', p->>'email', p->>'address',
     coalesce(p->>'notes',''), coalesce((p->>'sms_reminder')::boolean,true),
     coalesce(array(select jsonb_array_elements_text(p->'photos')),'{}'), st)
  returning * into new_row;

  return jsonb_build_object('id', new_row.id, 'ref', new_row.ref, 'status', new_row.status);
end $$;

revoke all on function public.create_booking(jsonb) from public, anon, authenticated;
grant execute on function public.create_booking(jsonb) to service_role;

-- ---------- 9. SECURITY (Row Level Security) -------------------------
alter table public.settings       enable row level security;
alter table public.services       enable row level security;
alter table public.blocked_dates  enable row level security;
alter table public.bookings       enable row level security;
alter table public.quote_requests enable row level security;
alter table public.site_photos    enable row level security;
alter table public.admins         enable row level security;

-- table access (RLS below decides which rows)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.services, public.site_photos to anon;
grant select, insert, update, delete on
  public.settings, public.services, public.blocked_dates, public.bookings,
  public.quote_requests, public.site_photos to authenticated;
grant select on public.admins to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on sequence public.booking_ref_seq to service_role, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- public visitors: may read active services/prices and website photos only
drop policy if exists "public read services" on public.services;
create policy "public read services" on public.services for select
  to anon, authenticated using (active or public.is_admin());
drop policy if exists "public read photos" on public.site_photos;
create policy "public read photos" on public.site_photos for select
  to anon, authenticated using (true);

-- the owner (admin) may do everything
do $$
declare tbl text;
begin
  foreach tbl in array array['settings','services','blocked_dates','bookings','quote_requests','site_photos']
  loop
    execute format('drop policy if exists "admin all" on public.%I', tbl);
    execute format('create policy "admin all" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', tbl);
  end loop;
end $$;

drop policy if exists "admin sees self" on public.admins;
create policy "admin sees self" on public.admins for select to authenticated
  using (user_id = auth.uid());

-- ---------- 10. FILE STORAGE -----------------------------------------
-- site-photos: public website images (only the owner can change them)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-photos','site-photos', true, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
-- booking-uploads: photos customers attach (private; visitors may only upload)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('booking-uploads','booking-uploads', false, 8388608, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

drop policy if exists "owner manages site photos" on storage.objects;
create policy "owner manages site photos" on storage.objects for all to authenticated
  using (bucket_id = 'site-photos' and public.is_admin())
  with check (bucket_id = 'site-photos' and public.is_admin());

drop policy if exists "visitors upload job photos" on storage.objects;
create policy "visitors upload job photos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'booking-uploads');

drop policy if exists "owner reads job photos" on storage.objects;
create policy "owner reads job photos" on storage.objects for select to authenticated
  using (bucket_id = 'booking-uploads' and public.is_admin());

-- ---------- DONE ------------------------------------------------------
-- Next: create your owner login (see SETUP-GUIDE.md, step 3).
select 'ClearView database is ready ✔' as result;
