#!/bin/bash
# Tests the AI coach Edge Function (supabase/functions/coach) locally with Deno.
# Supabase auth and the Anthropic API are replaced by coach-fn/mock.mjs, so no keys
# and no network are needed. Needs: ./setup.sh --deno
set -e
cd "$(dirname "$0")/.."
HERE="$(pwd)"; FN="$HERE/../../supabase/functions/coach"
pkill -f "coach-fn/mock.mjs" 2>/dev/null || true; pkill -f "deno run" 2>/dev/null || true
bash db/reset.sh >/dev/null
su postgres -c "psql -q -d phantom" <<SQL
grant service_role to authenticator; grant usage on schema public to service_role; grant all on all tables in schema public to service_role;
insert into auth.users(id,email) values ('55555555-5555-5555-5555-555555555555','ui@x.test');
insert into public.profiles(id,username,display_name) values ('55555555-5555-5555-5555-555555555555','testuser','Sam Test');
insert into public.private_profiles(id,birthdate) values ('55555555-5555-5555-5555-555555555555','2010-03-01');
SQL
(.bin/postgrest api/pg.conf > out/postgrest.log 2>&1 &)
(node coach-fn/mock.mjs > out/mock.log 2>&1 &)
SR=$(node -e '
const c=require("crypto");const b=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const h=b({alg:"HS256",typ:"JWT"}),p=b({role:"service_role",exp:4102444800});
console.log(h+"."+p+"."+c.createHmac("sha256","local-test-secret-that-is-at-least-32-chars-long").update(h+"."+p).digest("base64url"))')
(cd "$FN" && SUPABASE_URL=http://localhost:4000 SUPABASE_SERVICE_ROLE_KEY=$SR ANTHROPIC_API_KEY=test-key ANTHROPIC_BASE_URL=http://localhost:4000 COACH_DAILY_LIMIT=3 DENO_NO_UPDATE_CHECK=1 DENO_DIR="$HERE/.bin/denocache" "$HERE/.bin/deno" run --no-lock --node-modules-dir=none --allow-net --allow-env --allow-read index.ts > "$HERE/out/fn.log" 2>&1 &)
for i in $(seq 1 90); do curl -s -o /dev/null -X OPTIONS http://localhost:8000 && break; sleep 1; done
node coach-fn/test.mjs
pkill -f "coach-fn/mock.mjs" || true; pkill -f "deno run" || true
