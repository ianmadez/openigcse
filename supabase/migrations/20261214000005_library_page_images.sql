-- Page images for textbook passages (teaching plan, Stage B): scanned books and IGCSE textbooks, so diagrams show
-- as printed. Private bucket; objects live under <household_id>/<book sha256[:16]>/<page>.webp and only that
-- household can read them. The upload script writes with the service role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('library', 'library', false, 2097152, array['image/webp'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/webp'];

drop policy if exists library_select on storage.objects;
create policy library_select on storage.objects
  for select to authenticated
  using (bucket_id = 'library' and (storage.foldername(name))[1] = public.current_household_id()::text);

alter table objective_passages add column if not exists has_page_images boolean not null default false;
