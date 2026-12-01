begin;
-- The Grey Matter v61.1 — run once in the Supabase SQL editor. Safe to re-run. Never drops or alters your old tables
-- (grey_matter_data, grey_matter_records). Old data is imported by the app: Settings > Cloud sync > "Import old cloud data".
create sequence if not exists public.gm_seq;
grant usage, select on sequence public.gm_seq to authenticated;
create table if not exists public.gm_records(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 collection text not null, record_id text not null, payload jsonb not null,
 version int not null default 1, updated_at timestamptz not null default clock_timestamp(),
 primary key(user_id,collection,record_id));
alter table public.gm_records add column if not exists seq bigint not null default nextval('public.gm_seq');
create index if not exists gm_records_seq on public.gm_records(user_id,seq);
alter table public.gm_records enable row level security;
drop policy if exists gm_rw on public.gm_records;
create policy gm_rw on public.gm_records for select to authenticated using(user_id=auth.uid());
revoke insert,update,delete on public.gm_records from authenticated,anon; -- writes only through gm_push (keeps versions and seq ordering intact)
-- Batched optimistic push. row={c,i,p,bv}. New rows use INSERT .. ON CONFLICT DO NOTHING so two devices inserting the same
-- record never abort the batch; the loser is returned as a conflict (or accepted if the payload is identical).
create or replace function public.gm_push(rows jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare r jsonb; cur public.gm_records; ok jsonb:='[]'; cf jsonb:='[]'; nv int; ins int;
begin
 if auth.uid() is null then raise exception 'not authenticated'; end if;
 -- Serialize pushes for the same account so sequence allocation follows commit order.
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 617));
 for r in select * from jsonb_array_elements(rows) loop
  if (r->>'bv')::int=0 then
   insert into public.gm_records(collection,record_id,payload) values(r->>'c',r->>'i',r->'p') on conflict do nothing;
   get diagnostics ins=row_count;
   if ins=1 then ok:=ok||jsonb_build_object('c',r->>'c','i',r->>'i','v',1); continue; end if;
  end if;
  select * into cur from public.gm_records where user_id=auth.uid() and collection=r->>'c' and record_id=r->>'i' for update;
  if not found then cf:=cf||jsonb_build_object('c',r->>'c','i',r->>'i','p','{}'::jsonb,'v',0);
  elsif cur.version=(r->>'bv')::int then
   nv:=cur.version+1;
   update public.gm_records set payload=r->'p',version=nv,updated_at=clock_timestamp(),seq=nextval('public.gm_seq') where user_id=cur.user_id and collection=cur.collection and record_id=cur.record_id;
   ok:=ok||jsonb_build_object('c',r->>'c','i',r->>'i','v',nv);
  elsif cur.payload=r->'p' then ok:=ok||jsonb_build_object('c',r->>'c','i',r->>'i','v',cur.version);
  else cf:=cf||jsonb_build_object('c',cur.collection,'i',cur.record_id,'p',cur.payload,'v',cur.version); end if;
 end loop;
 return jsonb_build_object('ok',ok,'conf',cf);
end $$;
revoke all on function public.gm_push(jsonb) from public, anon;
grant execute on function public.gm_push(jsonb) to authenticated;
-- Private image bucket: JPEG only, 3 MB cap, per-user folders.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('grey-matter-images','grey-matter-images',false,3145728,array['image/jpeg'])
 on conflict(id) do update set public=false,file_size_limit=3145728,allowed_mime_types=array['image/jpeg'];
drop policy if exists gm_img on storage.objects;
create policy gm_img on storage.objects for all to authenticated
 using(bucket_id='grey-matter-images' and (storage.foldername(name))[1]=auth.uid()::text)
 with check(bucket_id='grey-matter-images' and (storage.foldername(name))[1]=auth.uid()::text);
-- After creating your account: Authentication > Providers > Email > turn OFF "Allow new users to sign up".

commit;
