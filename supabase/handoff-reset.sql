-- ENTREGA INICIAL: elimina exclusivamente la barbería de prueba `berlin-barber`
-- y sus usuarios asociados. Ejecutar una sola vez en el SQL Editor de Supabase.
-- No volver a ejecutar después de que el dueño comience a usar la aplicación.

do $$
declare
  target_business_id uuid;
  target_user_ids uuid[];
begin
  if (select count(*) from public.businesses) <> 1 then
    raise exception 'Limpieza cancelada: se esperaba exactamente una barbería de prueba';
  end if;

  select id into target_business_id
  from public.businesses
  where slug = 'berlin-barber';

  if target_business_id is null then
    raise exception 'Limpieza cancelada: no se encontró la barbería berlin-barber';
  end if;

  select coalesce(array_agg(user_id), array[]::uuid[])
  into target_user_ids
  from public.profiles
  where business_id = target_business_id;

  delete from storage.objects
  where bucket_id = 'business-logos'
    and (storage.foldername(name))[1] = target_business_id::text;

  delete from public.notifications where business_id = target_business_id;
  delete from public.push_subscriptions where business_id = target_business_id;
  delete from public.cash_entries where business_id = target_business_id;
  delete from public.appointments where business_id = target_business_id;
  delete from public.recurring_appointment_series where business_id = target_business_id;
  delete from public.schedule_exceptions where business_id = target_business_id;
  delete from public.weekly_schedules where business_id = target_business_id;
  delete from public.services where business_id = target_business_id;
  delete from public.barbers where business_id = target_business_id;
  delete from public.profiles where business_id = target_business_id;

  delete from public.businesses
  where id = target_business_id;

  delete from auth.users
  where id = any(target_user_ids);
end;
$$;

-- El resultado esperado para ambas consultas es 0.
select count(*) as businesses_remaining from public.businesses;
select count(*) as linked_profiles_remaining from public.profiles;
