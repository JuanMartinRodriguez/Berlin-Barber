-- Operaciones atómicas para turnos fijos y cierre de caja.

create or replace function public.create_recurring_appointments(
  p_barber_id uuid,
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
  new_series_id uuid;
  occurrence_date date;
  created_count integer := 0;
  skipped_count integer := 0;
  configured_interval integer;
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
  if p_duration not in (30, 45, 60) then
    raise exception 'Duración inválida';
  end if;

  select business_id, slot_interval_minutes into target_business_id, configured_interval
  from public.barbers
  where id = p_barber_id
    and business_id = private.current_business_id()
    and (private.current_role() = 'owner' or id = private.current_barber_id());

  if target_business_id is null then
    raise exception 'No tenés permiso para crear este turno';
  end if;
  if configured_interval <> p_duration then
    raise exception 'La duración no coincide con la configuración del barbero';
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
      and mod(extract(epoch from (p_start_time - active_start))::integer, p_duration * 60) = 0
      and (
        active_break_start is null
        or active_break_end is null
        or p_start_time + make_interval(mins => p_duration) <= active_break_start
        or p_start_time >= active_break_end
      );

    if slot_is_valid then
      begin
        insert into public.appointments (
          business_id, barber_id, recurring_series_id, appointment_date,
          start_time, duration_minutes, customer_name, customer_phone,
          status, source, created_by
        ) values (
          target_business_id, p_barber_id, new_series_id, occurrence_date,
          p_start_time, p_duration, trim(p_customer_name), trim(p_customer_phone),
          'confirmed', 'recurring', auth.uid()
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

create or replace function public.complete_appointment(
  p_appointment_id uuid,
  p_service_id uuid,
  p_service_name text,
  p_amount numeric,
  p_payment_method text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  target public.appointments%rowtype;
begin
  if p_amount <= 0 or p_payment_method not in ('cash', 'transfer', 'card') then
    raise exception 'Datos de cobro inválidos';
  end if;

  update public.appointments
  set status = 'completed', service_id = p_service_id, service_name = trim(p_service_name),
      final_amount = p_amount, payment_method = p_payment_method
  where id = p_appointment_id and status = 'confirmed'
  returning * into target;

  if target.id is null then
    raise exception 'El turno no existe, no está confirmado o no tenés permiso';
  end if;

  insert into public.cash_entries (
    business_id, barber_id, appointment_id, entry_date, description,
    amount, payment_method, created_by
  ) values (
    target.business_id, target.barber_id, target.id, target.appointment_date,
    trim(p_service_name) || ' · ' || target.customer_name,
    p_amount, p_payment_method, auth.uid()
  );
end;
$$;

revoke all on function public.create_recurring_appointments(uuid, text, text, date, date, time, integer) from public, anon;
revoke all on function public.complete_appointment(uuid, uuid, text, numeric, text) from public, anon;
grant execute on function public.create_recurring_appointments(uuid, text, text, date, date, time, integer) to authenticated;
grant execute on function public.complete_appointment(uuid, uuid, text, numeric, text) to authenticated;
