-- Private bucket for case documents
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  5242880, -- 5 MB
  array['image/jpeg','image/png','application/pdf']
)
on conflict (id) do nothing;

-- Users can read/write only their own case folders
-- Path convention: <caseId>/<questionId>/<uuid>-<filename>
create policy "Users can upload to their case folders"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'documents'
  and exists (
    select 1 from public.cases c
    where c.id::text = split_part(name, '/', 1)
      and c.owner_user_id = auth.uid()
  )
);

create policy "Users can read their case documents"
on storage.objects for select
to authenticated
using (
  bucket_id = 'documents'
  and exists (
    select 1 from public.cases c
    where c.id::text = split_part(name, '/', 1)
      and c.owner_user_id = auth.uid()
  )
);