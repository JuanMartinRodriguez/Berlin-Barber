-- Corrige las advertencias iniciales del Security Advisor.

do $$
begin
  if exists (
    select 1
    from pg_extension
    where extname = 'btree_gist'
      and extnamespace <> 'extensions'::regnamespace
  ) then
    alter extension btree_gist set schema extensions;
  end if;
end;
$$;

drop policy if exists business_logos_public_read on storage.objects;

-- El alta inicial se implementará mediante una Edge Function protegida.
-- No debe existir como SECURITY DEFINER dentro de un esquema expuesto por la API.
drop function if exists public.create_business_for_current_user(text, text, text);
