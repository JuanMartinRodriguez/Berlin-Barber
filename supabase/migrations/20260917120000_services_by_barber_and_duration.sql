-- Cada servicio pertenece a un barbero y define el tiempo real que bloquea en agenda.

alter table public.services
  add column if not exists barber_id uuid references public.barbers(id) on delete cascade,
  add column if not exists duration_minutes integer not null default 30;

update public.services as service
set barber_id = (
  select barber.id
  from public.barbers as barber
  join public.businesses as business on business.id = barber.business_id
  where barber.business_id = service.business_id
  order by (barber.profile_user_id = business.owner_user_id) desc, barber.created_at, barber.id
  limit 1
)
where service.barber_id is null;

do $$
begin
  if exists (select 1 from public.services where barber_id is null) then
    raise exception 'No se pudieron asociar todos los servicios a un barbero';
  end if;
end;
$$;

alter table public.services
  alter column barber_id set not null,
  drop constraint if exists services_business_id_name_key,
  drop constraint if exists services_duration_minutes_check;

alter table public.services
  add constraint services_duration_minutes_check
    check (duration_minutes between 15 and 240 and mod(duration_minutes, 15) = 0),
  add constraint services_business_barber_name_key unique (business_id, barber_id, name);

create index if not exists services_barber_id_idx on public.services(barber_id);

update public.barbers set slot_interval_minutes = 30 where slot_interval_minutes <> 30;

drop function if exists public.create_recurring_appointments(uuid, text, text, date, date, time, integer);

create function public.create_recurring_appointments(
  p_barber_id uuid,
  p_service_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_start_date date,
  p_end_date date,
  p_start_time time,
  p_duration integer
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  target_business_id uuid;
  selected_service public.services%rowtype;
  new_series_id uuid;
  occurrence_date date;
  created_count integer := 0;
  skipped_count integer := 0;
  active_start time;
  active_end time;
  active_break_start time;
  active_break_end time;
  day_is_working boolean;
  slot_is_valid boolean;
begin
  if p_end_date < p_start_date or p_end_date > p_start_date + 366 then
    raise exception 'Rango de repetición inválido';
  end if;

  select business_id into target_business_id
  from public.barbers
  where id = p_barber_id
    and business_id = private.current_business_id()
    and (private.current_role() = 'owner' or id = private.current_barber_id());

  if target_business_id is null then
    raise exception 'No tenés permiso para crear este turno';
  end if;

  select * into selected_service
  from public.services
  where id = p_service_id
    and business_id = target_business_id
    and barber_id = p_barber_id
    and active = true;

  if selected_service.id is null or selected_service.duration_minutes <> p_duration then
    raise exception 'El servicio o su duración no son váidos para este barbero';
  end if;

  insert into public.recurring_appointment_series (
    business_id, barber_id, customer_name, customer_phone, weekday,
    start_time, duration_minutes, starts_on, ends_on, created_by
  ) values (
    target_business_id, p_barber_id, trim(p_customer_name), trim(p_customer_phone),
    extract(dow from p_start_date)::smallint, p_start_time, p_duration,
    p_start_date, p_end_date, auth.uid()
  ) returning id into new_series_id;

  occurrence_date := p_start_date;
  while occurrence_date <= p_end_date loop
    select not is_closed, start_time, end_time, break_start, break_end
    into day_is_working, active_start, active_end, active_break_start, active_break_end
    from public.schedule_exceptions
    where barber_id = p_barber_id and exception_date = occurrence_date;

    if not found then
      select is_working, start_time, end_time, break_start, break_end
      into day_is_working, active_start, active_end, active_break_start, active_break_end
      from public.weekly_schedules
      where barber_id = p_barber_id
        and weekday = extract(dow from occurrence_date)::smallint;
    end if;

    slot_is_valid := coalesce(day_is_working, false)
      and active_start is not null
      and active_end is not null
      and p_start_time >= active_start
      and p_start_time + make_interval(mins => p_duration) <= active_end
      and mod(extract(epoch from p_start_time)::integer, 900) = 0
      and (
        active_break_start is null
        or active_break_end is null
        or p_start_time + make_interval(mins => p_duration) <= active_break_start
        or p_start_time >= active_break_end
      );

    if slot_is_valid then
      begin
        insert into public.appointments (
          business_id, barber_id, service_id, recurring_series_id, appointment_date,
          start_time, duration_minutes, customer_name, customer_phone,
          status, source, service_name, created_by
        ) values (
          target_business_id, p_barber_id, selected_service.id, new_series_id, occurrence_date,
          p_start_time, p_duration, trim(p_customer_name), trim(p_customer_phone),
          'confirmed', 'recurring', selected_service.name, auth.uid()
        );
        created_count := created_count + 1;
      exception when exclusion_violation then
        skipped_count := skipped_count + 1;
      end;
    else
      skipped_count := skipped_count + 1;
    end if;
    occurrence_date := occurrence_date + 7;
  end loop;

  if created_count = 0 then
    raise exception 'Todas las fechas solicitadas están ocupadas o fuera del horario disponible';
  end if;

  return jsonb_build_object('series_id', new_series_id, 'created', created_count, 'skipped', skipped_count);
end;
$$;

revoke all on function public.create_recurring_appointments(uuid, uuid, text, text, date, date, time, integer) from public, anon;
grant execute on function public.create_recurring_appointments(uuid, uuid, text, text, date, date, time, integer) to authenticated;
