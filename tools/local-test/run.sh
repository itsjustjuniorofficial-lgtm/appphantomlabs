#!/bin/bash
# Local test runner. See README.md. Usage:
#   ./run.sh unit                 TypeScript unit tests (plan builder, streaks, lifts, coach talk, moderation)
#   ./run.sh db                   SQL tests against a fresh database each (read the output: every line says what to expect)
#   ./run.sh api                  supabase-js calls through PostgREST, as the app makes them
#   ./run.sh web <name>           Playwright drive of the real web build (daily social coach looks quest plans lifts tour friends invite)
#   ./run.sh migrations-twice     every migration file must be safe to run again
#   ./run.sh stop                 stop PostgREST and the web server
set -e
cd "$(dirname "$0")"
HERE="$(pwd)"; ROOT="$HERE/../.."
sql() { su postgres -c "psql -q -d phantom"; }   # reads SQL from stdin
start_api() { pkill -f "postgrest api/pg.conf" 2>/dev/null || true; (.bin/postgrest api/pg.conf > out/postgrest.log 2>&1 &); sleep 2; }
case "$1" in
  unit)
    for t in unit/*.test.ts; do
      echo "== $t"; npx --yes -p esbuild@0.25.0 node unit/build.mjs "$t" "out/$(basename "$t" .ts).cjs" && node "out/$(basename "$t" .ts).cjs" | grep -E "FAIL|PASSED|[Pp]assed|[0-9]+ failed|=====|→" | tail -40
    done ;;
  db)
    for t in db/test*.sql; do echo "== $t"; bash db/reset.sh >/dev/null 2>&1; sql < "$t" 2>&1 | grep -v "^NOTICE\|^CONTEXT\|^HINT\|^WARNING"; done ;;
  migrations-twice)
    bash db/reset.sh >/dev/null 2>&1
    # init.sql is the base schema and is only ever run once, so it's skipped here.
    for f in $(ls "$ROOT"/supabase/migrations/*.sql | grep -v _init.sql); do su postgres -c "psql -q -v ON_ERROR_STOP=1 -d phantom" < "$f" >/dev/null 2>&1 && echo "ok   $(basename "$f")" || echo "FAIL $(basename "$f")"; done ;;
  api)
    bash db/reset.sh >/dev/null 2>&1
    echo "insert into auth.users(id,email) values ('11111111-1111-1111-1111-111111111111','a@t.test'),('33333333-3333-3333-3333-333333333333','c@t.test')" | sql
    start_api; node api/api.test.mjs | grep -E "FAIL|ALL PASSED" ;;
  web)
    [ -n "$2" ] || { echo "usage: ./run.sh web <daily|social|coach|looks|quest|plans|lifts|tour|friends|invite|split|games|boss|everyday>"; exit 1; }
    [ -d "$ROOT/dist" ] || { echo "Build first: (cd $ROOT && CI=1 npx expo export --platform web)"; exit 1; }
    bash db/reset.sh >/dev/null 2>&1
    echo "insert into auth.users(id,email) values ('55555555-5555-5555-5555-555555555555','ui@x.test')" | sql
    start_api
    pgrep -f "web/spa.py" >/dev/null || (python3 web/spa.py "$ROOT/dist" > out/spa.log 2>&1 &); sleep 1
    node "web/$2.js" ;;
  stop)
    pkill -f "postgrest api/pg.conf" || true; pkill -f "web/spa.py" || true ;;
  *) sed -n 2,9p "$0" ;;
esac
