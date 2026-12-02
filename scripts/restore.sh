#!/usr/bin/env bash
set -euo pipefail
backup=${1:?Informe o diretório do backup}
[[ ${2:-} == --empty-target ]] || { echo 'Use --empty-target para confirmar a restauração em um projeto isolado e vazio.' >&2; exit 2; }
compose=(docker compose -f compose.production.yaml)
(cd "$backup" && sha256sum --check SHA256SUMS)
tar -tzf "$backup/photos.tar.gz" > /dev/null
running=$("${compose[@]}" ps --services --status running app)
[[ -z $running ]] || { echo 'O serviço app precisa estar parado.' >&2; exit 1; }
"${compose[@]}" up -d --wait db
tables=$("${compose[@]}" exec -T db psql -U catalog -d catalog -Atc "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")
[[ $tables == 0 ]] || { echo 'O banco de destino deve estar vazio.' >&2; exit 1; }
"${compose[@]}" run --rm --no-deps -T migrate sh -ec 'test -z "$(ls -A /app/storage)"'
"${compose[@]}" exec -T db pg_restore --list < "$backup/database.dump" > /dev/null
"${compose[@]}" run --rm --no-deps -T migrate tar -xzf - -C /app/storage < "$backup/photos.tar.gz"
"${compose[@]}" exec -T db pg_restore -U catalog -d catalog --exit-on-error --single-transaction --no-owner < "$backup/database.dump"
echo 'Restauração concluída. Valide o catálogo e o painel antes de disponibilizar a instância.'
