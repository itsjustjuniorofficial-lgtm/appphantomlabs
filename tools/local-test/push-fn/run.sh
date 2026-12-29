#!/bin/bash
# Tests the reminders Edge Function (supabase/functions/push) locally with Deno.
# The test plays the push services (Apple, Google), so nothing leaves this machine.
# Needs: ./setup.sh --deno
set -e
cd "$(dirname "$0")/.."
HERE="$(pwd)"
pkill -f "push-fn/mock.mjs" 2>/dev/null || true; pkill -f "push-fn/entry.ts" 2>/dev/null || true; pkill -f "postgrest api/pg.conf" 2>/dev/null || true
bash db/reset.sh >/dev/null 2>&1
su postgres -c "psql -q -d phantom" <<SQL
grant service_role to authenticator;
insert into auth.users(id,email) values ('55555555-5555-5555-5555-555555555555','ui@x.test');
insert into public.profiles(id,username,display_name) values ('55555555-5555-5555-5555-555555555555','testuser','Sam Test');
SQL
(.bin/postgrest api/pg.conf > out/postgrest.log 2>&1 &)
(node push-fn/mock.mjs > out/mock.log 2>&1 &)
SR=$(node -e '
const c=require("crypto");const b=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const h=b({alg:"HS256",typ:"JWT"}),p=b({role:"service_role",exp:4102444800});
console.log(h+"."+p+"."+c.createHmac("sha256","local-test-secret-that-is-at-least-32-chars-long").update(h+"."+p).digest("base64url"))')
(SUPABASE_URL=http://localhost:4000 SUPABASE_SERVICE_ROLE_KEY=$SR DENO_NO_UPDATE_CHECK=1 DENO_DIR="$HERE/.bin/denocache" "$HERE/.bin/deno" run --no-lock --node-modules-dir=none --allow-net --allow-env --allow-read push-fn/entry.ts > "$HERE/out/fn.log" 2>&1 &)
for i in $(seq 1 90); do curl -s -o /dev/null -X OPTIONS http://localhost:8000 && break; sleep 1; done
node push-fn/test.mjs || { cat out/fn.log; FAILED=1; }
pkill -f "push-fn/mock.mjs" || true; pkill -f "push-fn/entry.ts" || true
exit ${FAILED:-0}
