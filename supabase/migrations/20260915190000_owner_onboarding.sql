-- Alta atómica de la primera barbería.
-- Solo puede ejecutarla el backend de Supabase con rol de servicio.

create or replace function public.bootstrap_business_owner(
  p_user_id uuid,
  p_business_name text,
  p_owner_name text,
  p_business_slug text
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  new_business_id uuid;
  new_barber_id uuid;
  owner_initials text;
  day_number integer;
begin
  -- La Edge Function ya validó el JWT. La clave foránea contra auth.users
  -- confirma además que el identificador pertenezca a un usuario existente.
  if p_user_id is null then
    raise exception 'Usuario inválido';
  end if;

  if exists (select 1 from public.profiles where user_id = p_user_id) then
    raise exception 'Este usuario ya pertenece a una barbería';
  end if;

  if char_length(trim(p_business_name)) not between 2 and 80 then
    raise exception 'Nombre de barbería inválido';
  end if;

  if char_length(trim(p_owner_name)) not between 2 and 100 then
    raise exception 'Nombre del dueño inválido';
  end if;

  if lower(trim(p_business_slug)) !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception 'Enlace de reservas inválido';
  end if;

  owner_initials := upper(
    left(split_part(trim(p_owner_name), ' ', 1), 1)
    || left(split_part(trim(p_owner_name), ' ', 2), 1)
  );
  if char_length(owner_initials) = 1 then
    owner_initials := upper(left(trim(p_owner_name), 2));
  end if;

  insert into public.businesses (owner_user_id, name, slug)
  values (p_user_id, trim(p_business_name), lower(trim(p_business_slug)))
  returning id into new_business_id;

  insert into public.profiles (user_id, business_id, full_name, role)
  values (p_user_id, new_business_id, trim(p_owner_name), 'owner');

  insert into public.barbers (business_id, profile_user_id, display_name, initials, slot_interval_minutes)
  values (new_business_id, p_user_id, trim(p_owner_name), owner_initials, 30)
  returning id into new_barber_id;

  for day_number in 0..6 loop
    insert into public.weekly_schedules (
      business_id, barber_id, weekday, is_working,
      start_time, end_time, break_start, break_end
    )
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

  return jsonb_build_object('business_id', new_business_id, 'barber_id', new_barber_id);
end;
$$;

revoke execute on function public.bootstrap_business_owner(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.bootstrap_business_owner(uuid, text, text, text) to service_role;
