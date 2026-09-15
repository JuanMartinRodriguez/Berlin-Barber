-- Permite que cada barbero cambie la duración de sus propios turnos.
-- Un trigger impide que modifique su identidad, vínculo o estado de acceso.

drop policy if exists barbers_self_update_schedule on public.barbers;
create policy barbers_self_update_schedule on public.barbers for update to authenticated
using (id = private.current_barber_id() and business_id = private.current_business_id())
with check (id = private.current_barber_id() and business_id = private.current_business_id());

create or replace function private.protect_barber_management_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.current_role() is distinct from 'owner' and (
    old.business_id is distinct from new.business_id
    or old.profile_user_id is distinct from new.profile_user_id
    or old.display_name is distinct from new.display_name
    or old.initials is distinct from new.initials
    or old.active is distinct from new.active
  ) then
    raise exception 'Solo el dueño puede modificar los datos y el acceso del barbero';
  end if;
  return new;
end;
$$;

drop trigger if exists barbers_protect_management_fields on public.barbers;
create trigger barbers_protect_management_fields
before update on public.barbers
for each row execute function private.protect_barber_management_fields();

revoke all on function private.protect_barber_management_fields() from public;
