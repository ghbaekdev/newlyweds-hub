-- Public bucket for PDFs converted from notices that an agency published only as HWP.
-- The daily sync uploads with the secret key (service_role bypasses storage policies);
-- anyone may read a file by its public URL, like the official documents it stands in for.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('housing-documents', 'housing-documents', true, 33554432, array['application/pdf'])
on conflict (id) do nothing;
