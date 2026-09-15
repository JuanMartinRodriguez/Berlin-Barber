-- Permite que el dueño reemplace su propio logo mediante upsert.
-- La lectura pública de la imagen continúa realizándose por la URL del bucket público.

create policy business_logos_owner_read on storage.objects for select to authenticated
using (
  bucket_id = 'business-logos'
  and private.current_role() = 'owner'
  and (storage.foldername(name))[1] = private.current_business_id()::text
);
