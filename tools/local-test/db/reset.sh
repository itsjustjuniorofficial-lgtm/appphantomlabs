#!/bin/bash
# Rebuilds the local "phantom" database: Supabase stand-ins, then every migration in order.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
M="$HERE/../../../supabase/migrations"
pkill -f "postgrest api/pg.conf" 2>/dev/null || true
su postgres -c "dropdb --if-exists phantom"
su postgres -c "psql -q -c 'drop role if exists authenticator; drop role if exists anon; drop role if exists authenticated; drop role if exists service_role;'" 2>&1 | grep -v NOTICE || true
su postgres -c "createdb phantom"
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d phantom" < "$HERE/stubs.sql" >/dev/null
for f in "$M"/*.sql; do su postgres -c "psql -q -v ON_ERROR_STOP=1 -d phantom" < "$f" >/dev/null 2>&1 || { echo "FAILED: $f"; exit 1; }; done
echo reset-done
