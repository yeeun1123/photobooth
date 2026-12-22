-- Supabase > SQL Editor 에 붙여넣고 실행하세요.
-- 먼저 아래 booth@example.com 세 군데를 포토부스 로그인용 이메일로 모두 바꾸세요.

-- 비공개 사진 보관함: 사진 한 장 10MB까지, JPG만
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photobooth', 'photobooth', false, 10485760, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg'];

drop policy if exists "booth upload" on storage.objects;
drop policy if exists "booth read"   on storage.objects;
drop policy if exists "booth delete" on storage.objects;

-- 포토부스 계정만 올리고, 보고, 지울 수 있습니다.
-- 손님은 QR에 담긴 7일짜리 링크로 자기 사진 한 장만 볼 수 있습니다.
create policy "booth upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'photobooth' and (auth.jwt() ->> 'email') = 'booth@example.com');

create policy "booth read" on storage.objects for select to authenticated
  using (bucket_id = 'photobooth' and (auth.jwt() ->> 'email') = 'booth@example.com');

create policy "booth delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photobooth' and (auth.jwt() ->> 'email') = 'booth@example.com');
