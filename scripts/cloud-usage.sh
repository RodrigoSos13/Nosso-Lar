#!/usr/bin/env bash
set -euo pipefail
config=${1:?Passe a configuração Wrangler do ambiente}
bucket=${2:?Passe o remoto rclone e o bucket privado}
npx --no-install wrangler d1 execute DB --remote --config "$config" --command \
  "SELECT (SELECT count(*) FROM properties WHERE publication = 'PUBLISHED') AS anuncios_publicados, count(*) AS conjuntos_em_uso, coalesce(sum(bytes),0) AS bytes_em_uso FROM (SELECT key,max(bytes) AS bytes FROM property_images GROUP BY key)"
rclone size "$bucket" --include '/photos/**' --json
