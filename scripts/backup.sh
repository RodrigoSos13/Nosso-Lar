#!/usr/bin/env bash
set -euo pipefail
umask 077
compose=(docker compose -f compose.production.yaml)
destination=${1:-backups}
mkdir -p "$destination"
work=$(mktemp -d "$destination/.nosso-lar-XXXXXXXX")
backup="$destination/$(date -u +%Y%m%dT%H%M%SZ)-${work##*-}"
was_running=0
cleanup() {
  if (( was_running )); then "${compose[@]}" start app >&2; fi
}
trap cleanup EXIT
running=$("${compose[@]}" ps --services --status running app)
if [[ $running == app ]]; then
  "${compose[@]}" stop app >&2
  was_running=1
fi
"${compose[@]}" exec -T db pg_dump -U catalog -d catalog --format=custom --no-owner > "$work/database.dump"
"${compose[@]}" exec -T db pg_restore --list < "$work/database.dump" > /dev/null
"${compose[@]}" run --rm --no-deps -T migrate tar -czf - -C /app/storage . > "$work/photos.tar.gz"
tar -tzf "$work/photos.tar.gz" > /dev/null
(cd "$work" && sha256sum database.dump photos.tar.gz > SHA256SUMS)
mv "$work" "$backup"
printf '%s\n' "$backup"
