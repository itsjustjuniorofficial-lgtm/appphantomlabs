\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- The Claude / ChatGPT connector SQL: plan levels and the "via AI app" stamp.
insert into auth.users values ('90000000-0000-0000-0000-000000000001','v@x');
insert into public.profiles (id, username, display_name) values ('90000000-0000-0000-0000-000000000001','vera','V');
insert into public.private_profiles (id, birthdate) values ('90000000-0000-0000-0000-000000000001','2000-01-01');
update public.private_profiles set trial_ends_at = now() - interval '1 day';

select 'levels connector ranks diet looks recap products coach_ai unknown (0 1 1 1 1 2 2 3): ' ||
  concat_ws(' ', public.feature_level('connector'), public.feature_level('ranks'), public.feature_level('diet'), public.feature_level('looks'),
    public.feature_level('recap'), public.feature_level('products'), public.feature_level('coach_ai'), public.feature_level('nope'));

set role authenticated;
-- A login from the app: no client_id in the token.
set request.jwt.claims = '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}';
select 'free account has connector (t): ' || public.has_feature('connector');
insert into public.habits (title, difficulty) values ('Read 10 pages', 'easy');
select 'app check-off: ' || public.toggle_habit((select id from public.habits limit 1), (now() at time zone 'utc')::date);
select 'app check-off via is null (t): ' || (via is null) from public.habit_completions;
select 'unchecked: ' || public.toggle_habit((select id from public.habits limit 1), (now() at time zone 'utc')::date);

-- A login through the connector: the AI app's OAuth client id is in the token.
set request.jwt.claims = '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated","client_id":"c0ffee00-0000-0000-0000-000000000001"}';
select 'request_client (c0ffee00-...): ' || public.request_client();
select 'connector check-off: ' || public.toggle_habit((select id from public.habits limit 1), (now() at time zone 'utc')::date);
select 'connector check-off via = client (t): ' || (via = 'c0ffee00-0000-0000-0000-000000000001') from public.habit_completions;

-- A connector login whose token has no client_id: the function's X-Phantom-Via header labels it.
set request.jwt.claims = '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}';
set request.headers = '{"x-phantom-via":"ai-app"}';
select 'header only request_client (ai-app): ' || public.request_client();
insert into public.habits (title, difficulty) values ('Stretch', 'easy');
select 'header check-off: ' || public.toggle_habit((select id from public.habits where title = 'Stretch'), (now() at time zone 'utc')::date);
select 'header check-off via = ai-app (t): ' || (c.via = 'ai-app') from public.habit_completions c join public.habits h on h.id = c.habit_id where h.title = 'Stretch';
reset request.headers;
set request.jwt.claims = '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated","client_id":"c0ffee00-0000-0000-0000-000000000001"}';

-- Free accounts still can't post in Community through the connector (error):
select 'free post (error):';
insert into public.messages (body) values ('hello');

reset role;
update public.private_profiles set plan = 'basic', plan_expires_at = now() + interval '30 days';
set role authenticated;
select 'can''t fake the label: posts with via = null, gets stamped anyway';
insert into public.messages (body, via) values ('hello from chat', null);
select 'message via = client (t): ' || (via = 'c0ffee00-0000-0000-0000-000000000001') from public.messages;
set request.jwt.claims = '{"sub":"90000000-0000-0000-0000-000000000001","role":"authenticated"}';
select 'app post pretending to be AI gets cleared:';
insert into public.messages (body, via) values ('hello from the app', 'fake');
select 'app message via is null (t): ' || (via is null) from public.messages where body = 'hello from the app';
