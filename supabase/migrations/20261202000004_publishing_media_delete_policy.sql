-- Allow users to remove only publishing assets stored beneath their own
-- user-id folder. The composer uses this when a user replaces/removes media.
drop policy if exists "publishing_media_delete_own" on storage.objects;

create policy "publishing_media_delete_own"
on storage.objects for delete to authenticated
using (
  bucket_id = 'publishing-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);
