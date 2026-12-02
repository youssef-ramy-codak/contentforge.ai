-- ContentForge Phase E: publishing-media storage bucket + RLS
-- Bucket: publishing-media (public URL, but write-protected by user folder)

insert into storage.buckets (id, name, public)
values ('publishing-media', 'publishing-media', true)
on conflict (id) do nothing;

-- Users may upload into their own folder only: {userId}/{filename}
create policy "publishing_media_insert_own"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'publishing-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Users may update their own objects (retries / overwrites)
create policy "publishing_media_update_own"
on storage.objects for update to authenticated
using (
  bucket_id = 'publishing-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Users may read their own objects
create policy "publishing_media_select_own"
on storage.objects for select to authenticated
using (
  bucket_id = 'publishing-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Public bucket -> objects are readable via public URL for publishing
create policy "publishing_media_select_public"
on storage.objects for select to anon
using (bucket_id = 'publishing-media');
