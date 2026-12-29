#!/bin/bash
# Local test runner. See README.md. Usage:
#   ./run.sh unit                 TypeScript unit tests (plan builder, streaks, own workouts, push-ups, moderation, crisis help)
#   ./run.sh db                   SQL tests against a fresh database each (read the output: every line says what to expect)
#   ./run.sh api                  supabase-js calls through PostgREST, as the app makes them
#   ./run.sh web <name>           Playwright drive of the real web build (daily social coach looks quest plans lifts tour friends invite split games boss everyday store maker pushups lockin setxp regimen)
#   ./run.sh web-all [names]      every web script, six at a time, each with its own database (results in out/web-<name>.txt)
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
    # Each file gets its own database, four at a time.
    mkdir -p out/db
    one() {
      n=$(basename "$1" .sql); d="phantom_db_${n//-/_}"
      bash db/reset.sh "$d" >/dev/null 2>&1 || echo "FAIL: the database didn't build"
      su postgres -c "psql -q -d $d" < "$1" 2>&1 | grep -v "^NOTICE\|^CONTEXT\|^HINT\|^WARNING"
      su postgres -c "dropdb $d"
    }
    export -f one
    ls db/test*.sql | xargs -P 4 -I{} bash -c 'one {} > "out/db/$(basename {} .sql).txt"'
    for t in db/test*.sql; do echo "== $t"; cat "out/db/$(basename "$t" .sql).txt"; done ;;
  migrations-twice)
    bash db/reset.sh >/dev/null 2>&1
    # init.sql is the base schema and is only ever run once, so it's skipped here.
    for f in $(ls "$ROOT"/supabase/migrations/*.sql | grep -v _init.sql); do su postgres -c "psql -q -v ON_ERROR_STOP=1 -d phantom" < "$f" >/dev/null 2>&1 && echo "ok   $(basename "$f")" || echo "FAIL $(basename "$f")"; done ;;
  api)
    bash db/reset.sh >/dev/null 2>&1
    echo "insert into auth.users(id,email) values ('11111111-1111-1111-1111-111111111111','a@t.test'),('33333333-3333-3333-3333-333333333333','c@t.test')" | sql
    start_api; node api/api.test.mjs | grep -E "FAIL|ALL PASSED" ;;
  web)
    [ -n "$2" ] || { echo "usage: ./run.sh web <daily|social|coach|looks|quest|plans|lifts|tour|friends|invite|split|games|boss|everyday|store|maker|pushups|lockin|setxp|regimen>"; exit 1; }
    [ -d "$ROOT/dist" ] || { echo "Build first: (cd $ROOT && CI=1 npx expo export --platform web)"; exit 1; }
    bash db/reset.sh >/dev/null 2>&1
    echo "insert into auth.users(id,email) values ('55555555-5555-5555-5555-555555555555','ui@x.test')" | sql
    start_api
    pgrep -f "web/spa.py" >/dev/null || (python3 web/spa.py "$ROOT/dist" > out/spa.log 2>&1 &); sleep 1
    node "web/$2.js" ;;
  web-all)
    shift; NAMES=("$@"); [ $# -gt 0 ] || NAMES=(looks games friends social boss everyday store daily plans lifts split tour quest invite coach maker pushups lockin setxp regimen)
    [ -d "$ROOT/dist" ] || { echo "Build first: (cd $ROOT && CI=1 npx expo export --platform web)"; exit 1; }
    bash db/reset.sh >/dev/null 2>&1
    echo "insert into auth.users(id,email) values ('55555555-5555-5555-5555-555555555555','ui@x.test')" | sql
    # A copy of the site, so a new build can run meanwhile.
    rm -rf out/site out/par; cp -r "$ROOT/dist" out/site; mkdir -p out/par web/.par
    pkill -f "web/spa.py" 2>/dev/null || true; (python3 web/spa.py "$HERE/out/site" > out/spa.log 2>&1 &)
    n=0
    for w in "${NAMES[@]}"; do
      n=$((n + 1)); su postgres -c "dropdb --if-exists phantom_$w" 2>/dev/null; su postgres -c "createdb -T phantom phantom_$w"
      sed "s#/phantom\"#/phantom_$w\"#; s/= 3999/= $((4000 + n))/" api/pg.conf > "out/par/$w.conf"
      sed "s/-d phantom\b/-d phantom_$w/g; s/localhost:3999/localhost:$((4000 + n))/g; s#(__dirname, '..', 'out')#(__dirname, '..', '..', 'out')#; s#(__dirname, 'fixtures')#(__dirname, '..', 'fixtures')#" "web/$w.js" > "web/.par/$w.js"
    done
    one() {
      .bin/postgrest "out/par/$1.conf" > "out/par/$1.log" 2>&1 & local api=$!; sleep 2
      timeout 400 node "web/.par/$1.js" > "out/web-$1.txt" 2>&1 || echo "SCRIPT FAILED" >> "out/web-$1.txt"
      kill $api; wait $api 2>/dev/null
      # "label: false" is a problem unless the script says so. Lines are for reading, this is the short version.
      echo "$1: $(grep -cE ': .*true' "out/web-$1.txt") ok, $(grep -cwE 'false|SCRIPT FAILED' "out/web-$1.txt") to look at"; grep -wE 'false|SCRIPT FAILED|Error' "out/web-$1.txt" | head -5 | cut -c1-220 || true
    }
    export -f one; printf '%s\n' "${NAMES[@]}" | xargs -P 6 -I{} bash -c 'one {}' || true
    for w in "${NAMES[@]}"; do su postgres -c "dropdb --if-exists phantom_$w"; done; rm -rf web/.par out/par ;;
  stop)
    pkill -f "postgrest api/pg.conf" || true; pkill -f "web/spa.py" || true ;;
  *) sed -n 2,10p "$0" ;;
esac
