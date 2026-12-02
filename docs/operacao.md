# Operação em VPS

## Infraestrutura

Use uma VPS Linux com Docker Engine, plugin Compose e espaço para banco, fotos, imagens Docker e backups temporários. Aponte o registro A para a VPS. Publique AAAA somente quando IPv6 estiver configurado. Permita 80/TCP, 443/TCP, 443/UDP e o acesso SSH restrito desejado. O Compose de produção conecta PostgreSQL apenas à rede interna.

Crie `.env` na raiz com permissões de leitura restritas ao operador. Configure `DOMAIN`, `ACME_EMAIL`, `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET` e `APP_IMAGE` conforme o README. Use credenciais diferentes para cada ambiente. O Caddy solicitará certificados automaticamente quando o domínio e as portas estiverem acessíveis. Se usar Cloudflare, comece com o DNS sem proxy para a emissão inicial e selecione **Full (strict)** ao ativar o proxy. Se precisar identificar o IP real para os limites do Better Auth, configure os CIDRs oficiais da Cloudflare como proxies confiáveis no Caddy e restrinja o acesso direto ao origin.

Antes de enviar ao GitHub, revise os arquivos preparados com `git diff --cached --name-only`. Versione o `.env.example` e mantenha o `.env`, dumps, backups e chaves fora do repositório. Crie a conta administrativa por entrada padrão na VPS. O e-mail e o hash da senha ficam no PostgreSQL e fazem parte do backup do banco.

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

## Restauração

1. Confira o conjunto de arquivos e use somente backups produzidos por operadores confiáveis.
2. Escolha um nome de projeto Compose exclusivo para criar redes e volumes vazios. Use um arquivo de ambiente separado para a recuperação e compile as imagens da revisão compatível com o backup. Não suba o proxy em um servidor de produção compartilhado durante o ensaio.
3. Execute o procedimento. Se falhar depois de gravar arquivos, recomece em volumes vazios de um novo projeto de recuperação.
4. Depois da restauração, suba `app` para aplicar as migrations compatíveis e verifique a saúde, a existência dos anúncios e o carregamento das fotos. Num ambiente de ensaio com HTTPS controlado, confirme também login e páginas privadas.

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

Para uma futura publicação no GHCR, crie um workflow de lançamento por tag com `packages: write`, publique os targets Docker `production` e `tools` com tags correspondentes, e registre seus digests. Na VPS, autentique o registry com acesso de leitura, faça pull de ambas as imagens, confirme a tag configurada em `APP_IMAGE` e suba o Compose sem build. O workflow atual valida a construção local.
