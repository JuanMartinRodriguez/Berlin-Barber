-- Berlin Barber: estructura inicial y permisos.
-- Ejecutar completa desde el SQL Editor de Supabase.

create extension if not exists pgcrypto;
create extension if not exists btree_gist;
create schema if not exists private;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  name text not null check (char_length(trim(name)) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  whatsapp text not null default '',
  address text not null default '',
  logo_url text,
  timezone text not null default 'America/Argentina/Cordoba',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 100),
  role text not null check (role in ('owner', 'barber')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  profile_user_id uuid unique references auth.users(id) on delete set null,
  display_name text not null check (char_length(trim(display_name)) between 2 and 100),
  initials text not null check (char_length(trim(initials)) between 1 and 4),
  slot_interval_minutes integer not null default 30 check (slot_interval_minutes in (30, 45, 60)),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index barbers_business_id_idx on public.barbers(business_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 80),
  price numeric(12, 2) not null check (price >= 0),
  active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, name)
);

create table public.weekly_schedules (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  barber_id uuid not null references public.barbers(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  is_working boolean not null default true,
  start_time time,
  end_time time,
  break_start time,
  break_end time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (barber_id, weekday),
  check (
    (not is_working and start_time is null and end_time is null)
    or (is_working and start_time is not null and end_time is not null and start_time < end_time)
  ),
  check (
    (break_start is null and break_end is null)
    or (
      is_working and break_start is not null and break_end is not null
      and break_start < break_end and start_time <= break_start and break_end <= end_time
    )
  )
);

create index weekly_schedules_business_id_idx on public.weekly_schedules(business_id);

create table public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  barber_id uuid not null references public.barbers(id) on delete cascade,
  exception_date date not null,
  is_closed boolean not null default false,
  start_time time,
  end_time time,
  break_start time,
  break_end time,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (barber_id, exception_date),
  check (
    (is_closed and start_time is null and end_time is null and break_start is null and break_end is null)
    or (not is_closed and start_time is not null and end_time is not null and start_time < end_time)
  ),
  check (
    (break_start is null and break_end is null)
    or (
      not is_closed and break_start is not null and break_end is not null
      and break_start < break_end and start_time <= break_start and break_end <= end_time
    )
  )
);

create index schedule_exceptions_business_date_idx on public.schedule_exceptions(business_id, exception_date);

create table public.recurring_appointment_series (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  barber_id uuid not null references public.barbers(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 100),
  customer_phone text not null check (char_length(trim(customer_phone)) between 6 and 30),
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  duration_minutes integer not null check (duration_minutes in (30, 45, 60)),
  starts_on date not null,
  ends_on date,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);

create index recurring_series_barber_idx on public.recurring_appointment_series(barber_id, active);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  barber_id uuid not null references public.barbers(id) on delete restrict,
  service_id uuid references public.services(id) on delete set null,
  recurring_series_id uuid references public.recurring_appointment_series(id) on delete set null,
  appointment_date date not null,
  start_time time not null,
  duration_minutes integer not null check (duration_minutes between 15 and 240),
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 100),
  customer_phone text not null check (char_length(trim(customer_phone)) between 6 and 30),
  status text not null default 'confirmed' check (status in ('confirmed', 'completed', 'cancelled', 'no_show')),
  source text not null default 'online' check (source in ('online', 'manual', 'recurring')),
  service_name text,
  final_amount numeric(12, 2) check (final_amount is null or final_amount >= 0),
  payment_method text check (payment_method is null or payment_method in ('cash', 'transfer', 'card')),
  cancellation_token uuid not null default gen_random_uuid() unique,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_no_overlap exclude using gist (
    barber_id with =,
    tsrange(
      appointment_date + start_time,
      appointment_date + start_time + make_interval(mins => duration_minutes),
      '[)'
    ) with &&
  ) where (status in ('confirmed', 'completed'))
);

create index appointments_business_date_idx on public.appointments(business_id, appointment_date);
create index appointments_barber_date_idx on public.appointments(barber_id, appointment_date, start_time);
create index appointments_series_idx on public.appointments(recurring_series_id) where recurring_series_id is not null;

create table public.cash_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  barber_id uuid not null references public.barbers(id) on delete restrict,
  appointment_id uuid unique references public.appointments(id) on delete restrict,
  entry_date date not null,
  description text not null,
  amount numeric(12, 2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('cash', 'transfer', 'card')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index cash_entries_business_date_idx on public.cash_entries(business_id, entry_date);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete cascade,
  type text not null check (type in ('new_appointment', 'appointment_changed', 'appointment_cancelled', 'reminder')),
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_recipient_idx on public.notifications(recipient_user_id, created_at desc);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger businesses_set_updated_at before update on public.businesses for each row execute function private.set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger barbers_set_updated_at before update on public.barbers for each row execute function private.set_updated_at();
create trigger services_set_updated_at before update on public.services for each row execute function private.set_updated_at();
create trigger weekly_schedules_set_updated_at before update on public.weekly_schedules for each row execute function private.set_updated_at();
create trigger schedule_exceptions_set_updated_at before update on public.schedule_exceptions for each row execute function private.set_updated_at();
create trigger recurring_series_set_updated_at before update on public.recurring_appointment_series for each row execute function private.set_updated_at();
create trigger appointments_set_updated_at before update on public.appointments for each row execute function private.set_updated_at();

create or replace function private.current_business_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select business_id from public.profiles where user_id = auth.uid() and active = true;
$$;

create or replace function private.current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where user_id = auth.uid() and active = true;
$$;

create or replace function private.current_barber_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.barbers where profile_user_id = auth.uid() and active = true;
$$;

create or replace function public.create_business_for_current_user(
  business_name text,
  owner_name text,
  business_slug text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_business_id uuid;
  new_barber_id uuid;
  owner_initials text;
  day_number integer;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión para crear una barbería';
  end if;

  if exists (select 1 from public.profiles where user_id = auth.uid()) then
    raise exception 'Este usuario ya pertenece a una barbería';
  end if;

  owner_initials := upper(left(split_part(trim(owner_name), ' ', 1), 1) || left(split_part(trim(owner_name), ' ', 2), 1));
  if char_length(owner_initials) = 1 then owner_initials := upper(left(trim(owner_name), 2)); end if;

  insert into public.businesses (owner_user_id, name, slug)
  values (auth.uid(), trim(business_name), lower(trim(business_slug)))
  returning id into new_business_id;

  insert into public.profiles (user_id, business_id, full_name, role)
  values (auth.uid(), new_business_id, trim(owner_name), 'owner');

  insert into public.barbers (business_id, profile_user_id, display_name, initials, slot_interval_minutes)
  values (new_business_id, auth.uid(), trim(owner_name), owner_initials, 30)
  returning id into new_barber_id;

  for day_number in 0..6 loop
    insert into public.weekly_schedules (business_id, barber_id, weekday, is_working, start_time, end_time, break_start, break_end)
    values (
      new_business_id,
      new_barber_id,
      day_number,
      day_number between 1 and 6,
      case when day_number between 1 and 6 then '09:00'::time end,
      case when day_number between 1 and 6 then '19:00'::time end,
      case when day_number between 1 and 6 then '13:00'::time end,
      case when day_number between 1 and 6 then '14:00'::time end
    );
  end loop;

  insert into public.services (business_id, name, price, display_order)
  values
    (new_business_id, 'Corte clásico', 15000, 1),
    (new_business_id, 'Corte y barba', 21000, 2),
    (new_business_id, 'Barba', 10000, 3);

  return new_business_id;
end;
$$;

alter table public.businesses enable row level security;
alter table public.profiles enable row level security;
alter table public.barbers enable row level security;
alter table public.services enable row level security;
alter table public.weekly_schedules enable row level security;
alter table public.schedule_exceptions enable row level security;
alter table public.recurring_appointment_series enable row level security;
alter table public.appointments enable row level security;
alter table public.cash_entries enable row level security;
alter table public.notifications enable row level security;

create policy businesses_public_read on public.businesses for select to anon using (true);
create policy businesses_member_read on public.businesses for select to authenticated using (id = private.current_business_id());
create policy businesses_owner_update on public.businesses for update to authenticated using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());

create policy profiles_member_read on public.profiles for select to authenticated
using (user_id = auth.uid() or (private.current_role() = 'owner' and business_id = private.current_business_id()));
create policy profiles_self_update on public.profiles for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid() and business_id = private.current_business_id());

create policy barbers_public_read on public.barbers for select to anon using (active = true);
create policy barbers_member_read on public.barbers for select to authenticated using (business_id = private.current_business_id());
create policy barbers_owner_insert on public.barbers for insert to authenticated with check (private.current_role() = 'owner' and business_id = private.current_business_id());
create policy barbers_owner_update on public.barbers for update to authenticated using (private.current_role() = 'owner' and business_id = private.current_business_id()) with check (business_id = private.current_business_id());
create policy barbers_owner_delete on public.barbers for delete to authenticated using (private.current_role() = 'owner' and business_id = private.current_business_id());

create policy services_public_read on public.services for select to anon using (active = true);
create policy services_member_read on public.services for select to authenticated using (business_id = private.current_business_id());
create policy services_owner_manage on public.services for all to authenticated using (private.current_role() = 'owner' and business_id = private.current_business_id()) with check (private.current_role() = 'owner' and business_id = private.current_business_id());

create policy weekly_schedules_public_read on public.weekly_schedules for select to anon using (true);
create policy weekly_schedules_member_read on public.weekly_schedules for select to authenticated using (business_id = private.current_business_id());
create policy weekly_schedules_owner_manage on public.weekly_schedules for all to authenticated using (private.current_role() = 'owner' and business_id = private.current_business_id()) with check (private.current_role() = 'owner' and business_id = private.current_business_id());
create policy weekly_schedules_barber_update on public.weekly_schedules for update to authenticated using (barber_id = private.current_barber_id()) with check (barber_id = private.current_barber_id() and business_id = private.current_business_id());

create policy schedule_exceptions_public_read on public.schedule_exceptions for select to anon using (true);
create policy schedule_exceptions_member_read on public.schedule_exceptions for select to authenticated using (business_id = private.current_business_id());
create policy schedule_exceptions_owner_manage on public.schedule_exceptions for all to authenticated using (private.current_role() = 'owner' and business_id = private.current_business_id()) with check (private.current_role() = 'owner' and business_id = private.current_business_id());
create policy schedule_exceptions_barber_manage on public.schedule_exceptions for all to authenticated using (barber_id = private.current_barber_id()) with check (barber_id = private.current_barber_id() and business_id = private.current_business_id());

create policy recurring_series_member_read on public.recurring_appointment_series for select to authenticated
using (business_id = private.current_business_id() and (private.current_role() = 'owner' or barber_id = private.current_barber_id()));
create policy recurring_series_member_insert on public.recurring_appointment_series for insert to authenticated
with check (business_id = private.current_business_id() and (private.current_role() = 'owner' or barber_id = private.current_barber_id()));
create policy recurring_series_member_update on public.recurring_appointment_series for update to authenticated
using (business_id = private.current_business_id() and (private.current_role() = 'owner' or barber_id = private.current_barber_id()))
with check (business_id = private.current_business_id() and (private.current_role() = 'owner' or barber_id = private.current_barber_id()));

create policy appointments_member_read on public.appointments for select to authenticated
using (business_id = private.current_business_id() and (private.current_role() = 'owner' or barber_id = private.current_barber_id()));
create policy appointments_member_insert on public.appointments for insert to authenticated
with check (business_id = private.current_business_id() and (private.current_role() = 'owner' or barber_id = private.current_barber_id()));
create policy appointments_member_update on public.appointments for update to authenticated
using (business_id = private.current_business_id() and (private.current_role() = 'owner' or barber_id = private.current_barber_id()))
with check (business_id = private.current_business_id() and (private.current_role() = 'owner' or barber_id = private.current_barber_id()));

create policy cash_owner_read on public.cash_entries for select to authenticated
using (private.current_role() = 'owner' and business_id = private.current_business_id());
create policy cash_member_insert on public.cash_entries for insert to authenticated
with check (business_id = private.current_business_id() and (private.current_role() = 'owner' or barber_id = private.current_barber_id()));
create policy cash_owner_update on public.cash_entries for update to authenticated
using (private.current_role() = 'owner' and business_id = private.current_business_id())
with check (private.current_role() = 'owner' and business_id = private.current_business_id());

create policy notifications_recipient_read on public.notifications for select to authenticated using (recipient_user_id = auth.uid());
create policy notifications_recipient_update on public.notifications for update to authenticated using (recipient_user_id = auth.uid()) with check (recipient_user_id = auth.uid());

revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant usage on schema private to authenticated;

grant select (id, name, slug, whatsapp, address, logo_url, timezone) on public.businesses to anon;
grant select (id, business_id, display_name, initials, slot_interval_minutes) on public.barbers to anon;
grant select (id, business_id, name, price, display_order) on public.services to anon;
grant select (id, business_id, barber_id, weekday, is_working, start_time, end_time, break_start, break_end) on public.weekly_schedules to anon;
grant select (id, business_id, barber_id, exception_date, is_closed, start_time, end_time, break_start, break_end) on public.schedule_exceptions to anon;

grant select on public.businesses, public.profiles, public.barbers, public.services, public.weekly_schedules, public.schedule_exceptions, public.recurring_appointment_series, public.appointments, public.cash_entries, public.notifications to authenticated;
grant update (name, whatsapp, address, logo_url, timezone) on public.businesses to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant insert, update, delete on public.barbers, public.services, public.weekly_schedules, public.schedule_exceptions to authenticated;
grant insert, update on public.recurring_appointment_series, public.appointments, public.cash_entries to authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke all on function public.create_business_for_current_user(text, text, text) from public;
grant execute on function public.create_business_for_current_user(text, text, text) to authenticated;
revoke all on function private.current_business_id() from public;
revoke all on function private.current_role() from public;
revoke all on function private.current_barber_id() from public;
grant execute on function private.current_business_id(), private.current_role(), private.current_barber_id() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-logos', 'business-logos', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy business_logos_public_read on storage.objects for select to public using (bucket_id = 'business-logos');
create policy business_logos_owner_insert on storage.objects for insert to authenticated
with check (bucket_id = 'business-logos' and private.current_role() = 'owner' and (storage.foldername(name))[1] = private.current_business_id()::text);
create policy business_logos_owner_update on storage.objects for update to authenticated
using (bucket_id = 'business-logos' and private.current_role() = 'owner' and (storage.foldername(name))[1] = private.current_business_id()::text)
with check (bucket_id = 'business-logos' and private.current_role() = 'owner' and (storage.foldername(name))[1] = private.current_business_id()::text);
create policy business_logos_owner_delete on storage.objects for delete to authenticated
using (bucket_id = 'business-logos' and private.current_role() = 'owner' and (storage.foldername(name))[1] = private.current_business_id()::text);
