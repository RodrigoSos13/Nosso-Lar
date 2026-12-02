# Operação em VPS

## Infraestrutura

Use Ubuntu Server LTS atualizado, com Docker Engine e o plugin Compose instalados pelo repositório oficial. Verifique `docker compose version` e `sudo systemctl is-active docker`. Reserve espaço para banco, fotos, imagens Docker e backups temporários. [Instalação oficial do Docker no Ubuntu](https://docs.docker.com/engine/install/ubuntu/). Aponte o registro A para a VPS. Publique AAAA somente quando IPv6 estiver configurado. Permita 80/TCP, 443/TCP, 443/UDP e o acesso SSH restrito desejado. O Compose de produção conecta PostgreSQL apenas à rede interna.

Crie `.env` na raiz com permissões de leitura restritas ao operador. Configure `DOMAIN`, `ACME_EMAIL`, `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET` e `APP_IMAGE` conforme o README. Use credenciais diferentes para cada ambiente. O Caddy solicitará certificados automaticamente quando o domínio e as portas estiverem acessíveis. Se usar Cloudflare, comece com o DNS sem proxy para a emissão inicial e selecione **Full (strict)** ao ativar o proxy. Se precisar identificar o IP real para os limites do Better Auth, configure os CIDRs oficiais da Cloudflare como proxies confiáveis no Caddy e restrinja o acesso direto ao origin.

Antes de enviar ao GitHub, revise os arquivos preparados com `git diff --cached --name-only`. Versione o `.env.example` e mantenha o `.env`, dumps, backups e chaves fora do repositório. Crie a conta administrativa por entrada padrão na VPS. O e-mail e o hash da senha ficam no PostgreSQL e fazem parte do backup do banco.

Na primeira instalação, crie o arquivo com `umask 077`, `touch .env` e `chmod 600 .env`. Use `openssl rand -hex 24` para a senha do PostgreSQL e `openssl rand -hex 32` para o segredo de autenticação. Preencha `DOMAIN` com o domínio público sem `https://` e `ACME_EMAIL` com o e-mail operacional.

```sh
docker compose -f compose.production.yaml up -d --build --wait
docker compose -f compose.production.yaml ps
docker compose -f compose.production.yaml logs --tail=100 app caddy
```

Crie o administrador por entrada padrão. Execute os comandos Bash a partir da raiz.

```bash
read -rs -p 'Senha do administrador: ' catalog_admin_password
printf '\n'
printf '%s\n' "$catalog_admin_password" | docker compose -f compose.production.yaml run --rm --no-deps -T migrate npm run admin:create -- 'admin@exemplo.com' 'Seu nome'
unset catalog_admin_password
```

## Backups

Agende `./scripts/backup.sh /caminho/seguro/backups` em horário de baixa demanda. O script para o app durante a captura para sincronizar banco e arquivos, verifica o dump e o tar, escreve os hashes SHA-256 e tenta religar o app mesmo após uma falha. Durante a captura, interrompa outras operações que escrevam no banco ou no diretório de mídia.

Copie os diretórios versionados para armazenamento externo criptografado e restrito. Exemplo de retenção inicial com sete cópias diárias, quatro semanais e três mensais, ajustada ao espaço e ao objetivo de recuperação. A cada atualização, guarde também a tag ou o commit da aplicação associado ao backup. Confira a conclusão da cópia externa antes de apagar arquivos locais ou vencer a retenção.

### Agendamento e cópia externa

Exemplo para Ubuntu com a aplicação em `/opt/nosso-lar`, backups locais em `/var/backups/nosso-lar` e um repositório dedicado Restic em outro provedor ou servidor. Instale `restic` e `util-linux`. Configure `RESTIC_REPOSITORY`, `RESTIC_PASSWORD_FILE` e as credenciais do destino em `/etc/nosso-lar/backup.env`, com permissão `0600`. Inicialize o destino uma única vez com `restic init` no ambiente configurado e guarde a senha de recuperação fora da VPS. [Documentação do Restic](https://restic.readthedocs.io/en/stable/040_backup.html).

Salve o seguinte como `/usr/local/sbin/nosso-lar-backup`, com permissão `0750`. A retenção remota agrupa snapshots por host e tag, pois cada backup local tem um caminho distinto. Remova backups locais manualmente pela política da equipe, após confirmar a cópia externa e a disponibilidade de espaço. Agende `restic check` e a manutenção `restic prune` separadamente, e teste a recuperação de um snapshot externo periodicamente.

```bash
#!/usr/bin/env bash
set -euo pipefail
umask 077
mkdir -p /var/backups/nosso-lar
exec 9>/var/backups/nosso-lar/.backup.lock
flock -n 9
backup=$(./scripts/backup.sh /var/backups/nosso-lar)
restic backup --tag nosso-lar --group-by host,tags "$backup"
restic forget --tag nosso-lar --group-by host,tags --keep-daily 7 --keep-weekly 4 --keep-monthly 3
```

Em `/etc/systemd/system/nosso-lar-backup.service`:

```ini
[Unit]
Description=Backup e cópia externa do Nosso Lar
Wants=network-online.target
After=network-online.target docker.service
Requires=docker.service

[Service]
Type=oneshot
WorkingDirectory=/opt/nosso-lar
EnvironmentFile=/etc/nosso-lar/backup.env
ExecStart=/usr/local/sbin/nosso-lar-backup
```

Em `/etc/systemd/system/nosso-lar-backup.timer`, ajuste o horário conforme o fuso da VPS. Neste exemplo, a captura começa às 03h no horário de Itaituba. Um disparo perdido roda quando a unidade volta a ficar disponível.

```ini
[Unit]
Description=Backup diário do Nosso Lar

[Timer]
OnCalendar=*-*-* 03:00:00 America/Santarem
Persistent=true

[Install]
WantedBy=timers.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl start nosso-lar-backup.service
sudo journalctl -u nosso-lar-backup.service -n 50 --no-pager
sudo systemctl enable --now nosso-lar-backup.timer
systemctl list-timers nosso-lar-backup.timer
```

## Restauração

1. Confira o conjunto de arquivos e use somente backups produzidos por operadores confiáveis.
2. Escolha um nome de projeto Compose exclusivo para criar redes e volumes vazios. Use um arquivo de ambiente separado para a recuperação e compile as imagens da revisão compatível com o backup. Não suba o proxy em um servidor de produção compartilhado durante o ensaio.
3. Execute o procedimento. Se falhar depois de gravar arquivos, recomece em volumes vazios de um novo projeto de recuperação.
4. Depois da restauração, suba `app` para aplicar as migrations compatíveis e verifique a saúde, a existência dos anúncios e o carregamento das fotos. Num ambiente de ensaio com HTTPS controlado, confirme também login e páginas privadas.

Para recuperar a cópia externa, consulte `restic snapshots --tag nosso-lar` e execute `restic restore ID_DO_SNAPSHOT --target /caminho/do/ensaio`. Localize o diretório que contém `SHA256SUMS` e passe esse diretório ao script abaixo.

```sh
export COMPOSE_PROJECT_NAME=nosso-lar-recuperacao
export COMPOSE_ENV_FILES=/caminho/recuperacao.env
docker compose -f compose.production.yaml build migrate app
./scripts/restore.sh /caminho/do/backup --empty-target
docker compose -f compose.production.yaml up -d --wait app
docker compose -f compose.production.yaml exec -T app node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>{if(!r.ok)process.exitCode=1;console.log(r.status)})"
```

## Limpeza de mídia

Visualize órfãos com `docker compose -f compose.production.yaml run --rm --no-deps -T migrate npm run media:clean`. A rotina ignora arquivos recentes e preserva qualquer arquivo referenciado por um anúncio, inclusive rascunhos e duplicatas. Depois de fazer backup e de pausar envios de fotos, acrescente `-- --apply` para excluir os órfãos. Configure um alerta para uso do disco.

## Atualização e rollback

1. Termine os testes da nova versão, identifique sua tag e faça um backup verificado.
2. Atualize código e tag. Construa as imagens, pare o app e execute `docker compose -f compose.production.yaml up -d --build --wait`.
3. Verifique `/api/health`, catálogo, uma foto, login e edição de um rascunho. Mantenha as duas tags até concluir a validação.
4. Se as migrations forem compatíveis com a versão anterior, volte à tag anterior e suba os serviços. Se o schema for incompatível, recupere o backup pré-atualização em novos volumes com a versão anterior. Preserve os volumes da falha para investigar a ocorrência e reconcilie alterações posteriores ao backup antes de reabrir o serviço.

## Publicação versionada no GHCR

Publique uma release no GitHub com tag no formato `v1.0.0`. O workflow chama a CI e, após sucesso, constrói os targets `production` e `tools` e publica as tags `v1.0.0` e `v1.0.0-tools`. Use uma tag nova por release. Confira os digests no GHCR e a visibilidade do pacote. A autenticação do workflow usa o `GITHUB_TOKEN`; quando o pacote for privado, autentique a VPS com uma credencial de leitura usando `docker login ghcr.io --password-stdin`. [Publicação no GHCR pelo GitHub Actions](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images).

Na VPS, use os arquivos da mesma release e defina, por exemplo, `APP_IMAGE=ghcr.io/conta/nosso-lar:v1.0.0` no `.env`. Em uma atualização, faça o backup com a configuração anterior antes de mudar a tag ou as migrations.

```sh
docker compose -f compose.production.yaml pull
docker compose -f compose.production.yaml up -d --no-build --wait
docker compose -f compose.production.yaml ps
curl -fsS https://seu-dominio.com.br/api/health
```

## Monitoramento básico

- Configure uma verificação HTTPS externa de `/api/health` a cada 1–5 minutos, com alerta após falhas consecutivas. Confira também a página inicial e o vencimento do certificado. O health check consulta o PostgreSQL.
- Acompanhe a memória da VPS com `free -h` e o consumo dos containers com `docker stats --no-stream`. Investigue crescimento contínuo, reinicializações ou OOM antes de aumentar limites.
- Acompanhe disco e inodes com `df -h` e `df -i`, uso do Docker com `docker system df` e mídia com `docker compose -f compose.production.yaml exec -T app du -sh /app/storage`. Comece com alerta em 80% e ajuste à taxa de crescimento. Acompanhe o tamanho da área de backups separadamente.
- Use `docker compose -f compose.production.yaml logs --since=1h app caddy db` para diagnóstico. A pilha usa driver `local`, com rotação de três arquivos de até 10 MB por container. [Driver local do Docker](https://docs.docker.com/engine/logging/drivers/local/).
- Inspecione o journal da unidade de backup e confira a idade do último snapshot externo. Dispare alerta se houver falha no timer ou se nenhum snapshot novo chegar em 26 horas. O backup faz uma pausa planejada do app.
