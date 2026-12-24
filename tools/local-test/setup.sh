#!/bin/bash
# One-time setup for the local test stack (Linux, run as root, e.g. a Claude Code cloud session).
# Installs PostgreSQL 16 if missing and downloads PostgREST (and optionally Deno) into .bin/.
set -e
cd "$(dirname "$0")"
mkdir -p .bin out
if ! command -v psql >/dev/null; then apt-get update -qq && apt-get install -y -qq postgresql >/dev/null; fi
service postgresql start >/dev/null
if [ ! -x .bin/postgrest ]; then
  curl -sSL -o .bin/pg.tar.xz https://github.com/PostgREST/postgrest/releases/download/v12.2.12/postgrest-v12.2.12-linux-static-x86-64.tar.xz
  tar -xJf .bin/pg.tar.xz -C .bin && rm .bin/pg.tar.xz
fi
.bin/postgrest --version
# Deno is only needed for the reminders Edge Function test (push-fn/).
if [ "$1" = "--deno" ] && [ ! -x .bin/deno ]; then
  curl -sSL -o .bin/deno.zip https://github.com/denoland/deno/releases/latest/download/deno-x86_64-unknown-linux-gnu.zip
  (cd .bin && python3 -c "import zipfile; zipfile.ZipFile('deno.zip').extractall('.')" && chmod +x deno && rm deno.zip)
  .bin/deno --version | head -1
fi
echo "setup done"
