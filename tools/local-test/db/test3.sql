\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
insert into auth.users values ('66666666-6666-6666-6666-666666666666','gym@x.com');
insert into auth.users values ('77777777-7777-7777-7777-777777777777','other@x.com');
insert into storage.objects (bucket_id, name) values ('proofs', '66666666-6666-6666-6666-666666666666/a.jpg'), ('proofs', '77777777-7777-7777-7777-777777777777/b.jpg');
set role authenticated;
set request.jwt.claim.sub = '77777777-7777-7777-7777-777777777777';
select 'other profile: ' || username from create_profile('othergym','Other','2005-01-01');
set request.jwt.claim.sub = '66666666-6666-6666-6666-666666666666';
select 'profile: ' || username from create_profile('gymrat','Gym','2008-01-01');
select 'no photo (needs-photo): ' || log_workout(current_date, 'Push', array['chest'], array['triceps'], null);
select 'someone else''s photo (needs-photo): ' || log_workout(current_date, 'Push', array['chest'], array['triceps'], '77777777-7777-7777-7777-777777777777/b.jpg');
select 'bad muscle (error): ' || log_workout(current_date, 'Push', array['neck'], array[]::text[], '66666666-6666-6666-6666-666666666666/a.jpg');
select 'empty primary (error): ' || log_workout(current_date, 'Push', array[]::text[], array[]::text[], '66666666-6666-6666-6666-666666666666/a.jpg');
select 'old day (error): ' || log_workout(current_date - 5, 'Push', array['chest'], array[]::text[], '66666666-6666-6666-6666-666666666666/a.jpg');
select 'valid (done): ' || log_workout(current_date, 'Push', array['chest','shoulders'], array['triceps'], '66666666-6666-6666-6666-666666666666/a.jpg');
select 'second today (already): ' || log_workout(current_date, 'Legs', array['quads'], array[]::text[], '66666666-6666-6666-6666-666666666666/a.jpg');
select 'XP (expect 35): ' || total_xp from profiles where id = auth.uid();
select 'my logs: ' || count(*) from workout_logs;
select 'direct insert (denied): ' || 'x' from (select 1) t where false;
insert into workout_logs (user_id, day, focus, primary_muscles) values (auth.uid(), current_date - 1, 'Fake', array['chest']);
update workout_logs set primary_muscles = array['chest','lats'];
set request.jwt.claim.sub = '77777777-7777-7777-7777-777777777777';
select 'other sees my logs (expect 0): ' || count(*) from workout_logs;
reset role;
set role anon;
select 'anon call (denied): ' || log_workout(current_date, 'Push', array['chest'], array[]::text[], null);
