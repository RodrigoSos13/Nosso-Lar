#!/usr/bin/env bash
set -euo pipefail
umask 077
config=${1:?Passe a configuração Wrangler do ambiente}
source=${2:?Passe o remoto rclone e o bucket privado}
destination=${3:-backups}
mkdir -p "$destination"
work=$(mktemp -d "$destination/.cloud-snapshot-XXXXXXXX")
mkdir "$work/photos"
# Execute durante uma janela sem alterações administrativas.
npx --no-install wrangler d1 export DB --remote --skip-confirmation --config "$config" --output "$work/d1.sql"
rclone copy "$source" "$work" --include '/photos/**'
(
  cd "$work"
  find d1.sql photos -type f -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS
  sha256sum --check --status SHA256SUMS
)
path="$destination/$(date -u +%Y%m%dT%H%M%SZ)-${work##*-}"
mv "$work" "$path"
printf '%s\n' "$path"
