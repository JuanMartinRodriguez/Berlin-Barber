-- Datos visibles del equipo y permisos limitados para administrar accesos.

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists invite_status text not null default 'active'
  check (invite_status in ('active', 'pending'));

update public.profiles as profile
set email = lower(auth_user.email)
from auth.users as auth_user
where auth_user.id = profile.user_id and profile.email is null;

create unique index if not exists profiles_business_email_unique
  on public.profiles (business_id, lower(email))
  where email is not null;

drop policy if exists profiles_owner_update_access on public.profiles;
create policy profiles_owner_update_access on public.profiles for update to authenticated
using (private.current_role() = 'owner' and business_id = private.current_business_id())
with check (private.current_role() = 'owner' and business_id = private.current_business_id());

create or replace function private.protect_profile_access()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.active is distinct from new.active and private.current_role() is distinct from 'owner' then
    raise exception 'Solo el dueño puede cambiar el acceso de un integrante';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_access on public.profiles;
create trigger profiles_protect_access before update of active on public.profiles
for each row execute function private.protect_profile_access();

revoke all on function private.protect_profile_access() from public;
grant update (active, invite_status) on public.profiles to authenticated;
