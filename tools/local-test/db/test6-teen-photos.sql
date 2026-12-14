\set ON_ERROR_STOP 0
\pset tuples_only on
insert into auth.users values ('dddddddd-dddd-dddd-dddd-dddddddddddd','d@x.com'),('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','e@x.com');
insert into public.profiles (id, username, display_name) values ('dddddddd-dddd-dddd-dddd-dddddddddddd','delta','D'),('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','echo','E');
insert into public.private_profiles (id, birthdate) values ('dddddddd-dddd-dddd-dddd-dddddddddddd', current_date - interval '20 years'), ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', current_date - interval '16 years');
set role authenticated;
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
insert into public.progress_photos (day, kind, path) values ((now() at time zone 'utc')::date, 'physique', 'dddddddd-dddd-dddd-dddd-dddddddddddd/progress/1.jpg');
select 'adult physique ok (1): ' || count(*) from public.progress_photos;
set request.jwt.claim.sub = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
select 'teen physique (error next):';
insert into public.progress_photos (day, kind, path) values ((now() at time zone 'utc')::date, 'physique', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee/progress/1.jpg');
insert into public.progress_photos (day, kind, path) values ((now() at time zone 'utc')::date, 'face', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee/progress/2.jpg');
select 'teen face ok, physique 0: ' || string_agg(kind, ',') from public.progress_photos;
