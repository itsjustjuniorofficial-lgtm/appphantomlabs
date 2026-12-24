#!/bin/bash
# Rebuilds the local "phantom" database: Supabase stand-ins, then every migration in order.
# `bash db/reset.sh phantom_x` builds one with another name, so tests can run side by side.
set -e
DB="${1:-phantom}"
HERE="$(cd "$(dirname "$0")" && pwd)"
M="$HERE/../../../supabase/migrations"
[ "$DB" != phantom ] || pkill -f "postgrest api/pg.conf" 2>/dev/null || true
su postgres -c "dropdb --if-exists $DB"
su postgres -c "createdb $DB"
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB" < "$HERE/stubs.sql" >/dev/null
for f in "$M"/*.sql; do su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB" < "$f" >/dev/null 2>&1 || { echo "FAILED: $f"; exit 1; }; done
echo reset-done
