# Operação na Cloudflare

## Limites e decisão de custo

Cloudflare Workers Free tem 100 mil requisições por dia, 10 ms de CPU e 50 subrequisições por invocação, 128 MB de memória e até 1 s de startup. A documentação atual informa um limite de 64 MiB descompactados por Worker. D1 Free oferece 5 milhões de linhas lidas e 100 mil gravadas por dia, com até 500 MB por base e 5 GB na conta. R2 Standard inclui 10 GB-mês, 1 milhão de operações Classe A e 10 milhões de Classe B por mês. O plano gratuito do Access é adequado a equipes com menos de 50 usuários. O R2 exige ativação de assinatura e pode cobrar pelo excedente. Se a operação exigir garantia de custo zero sem assinatura, mantenha a pilha original. Outra opção seria uma versão com fotos publicadas junto aos assets estáticos, que exigiria uma mudança no fluxo de atualização de mídia. A migração com upload pelo painel depende de R2. [Workers](https://developers.cloudflare.com/workers/platform/limits/) · [D1](https://developers.cloudflare.com/d1/platform/limits/) · [Preços D1](https://developers.cloudflare.com/d1/platform/pricing/) · [Cloudflare Access](https://www.cloudflare.com/sase/products/access/) · [Inscrição R2](https://developers.cloudflare.com/r2/get-started/) · [Preços R2](https://developers.cloudflare.com/r2/pricing/).

O upload otimiza as quatro variantes no dispositivo. O corpo enviado tem limite inferior a 2 MB e o Worker valida sua estrutura em vez de decodificar pixels. Cada foto nova grava quatro objetos. As visitas atingem o D1 ao consultar publicação, e o cache de bytes reduz operações GET no R2. O cache de um datacenter pode estar frio após um período de baixa demanda, e os limites de CPU em produção devem ser medidos em Analytics.

Use o painel Workers & Pages para erros, CPU e invocações, D1 Metrics para linhas e R2 Metrics para armazenamento e operações. Comece com alertas a 70% e 85% das franquias, conforme os recursos disponíveis na conta, e verifique faturamento regularmente. `scripts/cloud-usage.sh CONFIG REMOTO:BUCKET` mede referências e inventário; um inventário R2 consome operações LIST e não substitui os contadores de faturamento. Mantenha o plano Workers Free e desative uploads administrativos se o consumo de R2 se aproximar do teto. Os avisos de uso não são um bloqueio de cobrança.

## Configurar e publicar

As etapas abaixo criam recursos externos e são destinadas ao operador, após autorizar a assinatura R2. Planeje duas URLs `workers.dev`. Podem ser usadas no primeiro ensaio e o domínio comercial pode ser configurado depois. A Cloudflare recomenda domínio próprio ou rota para tráfego crítico. [workers.dev e Access](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/).

1. Autentique o Wrangler e configure o subdomínio `workers.dev` da conta. Crie a base D1 e o bucket R2 Standard. Mantenha o bucket privado, com `r2.dev` desativado.
2. Copie `.env.example` para um arquivo privado, preencha nomes, identificador D1 e origens HTTPS, e exporte as variáveis `CF_*` no shell. `CF_PUBLIC_WORKER` e `CF_ADMIN_WORKER` precisam corresponder aos hosts escolhidos.
3. Prepare o Worker público e aplique as migrations pela configuração de produção. Revise o dry run e publique explicitamente.

```sh
npx wrangler login
npx wrangler d1 create nosso-lar-prod
npx wrangler r2 bucket create nosso-lar-photos

node scripts/worker-config.mjs public
npx wrangler d1 migrations apply DB --config .wrangler.deploy.json --remote
WRANGLER_CONFIG=.wrangler.deploy.json npm run build
npx wrangler deploy --config dist/server/wrangler.json --dry-run
npx wrangler deploy --config dist/server/wrangler.json
```

4. Gere o bundle administrativo em seguida. A configuração gerada e o diretório `dist` correspondem ao último modo compilado. Até que os segredos e a política Access estejam configurados, o painel bloqueia solicitações.

```sh
node scripts/worker-config.mjs admin
WRANGLER_CONFIG=.wrangler.deploy.json npm run build
npx wrangler deploy --config dist/server/wrangler.json --dry-run
npx wrangler deploy --config dist/server/wrangler.json
```

5. No Zero Trust, proteja **a URL inteira do Worker administrativo**, inclusive rotas de API e mídia. Use uma política Allow para e-mails individuais verificados. Copie a audiência da aplicação (AUD), o emissor exato, como `https://equipe.cloudflareaccess.com`, e a lista de e-mails reais autorizados, separada por vírgula. Execute os três comandos com o último build administrativo e informe cada valor pelo prompt.

```sh
npx wrangler secret put ACCESS_ISSUER --config dist/server/wrangler.json
npx wrangler secret put ACCESS_AUDIENCE --config dist/server/wrangler.json
npx wrangler secret put ACCESS_EMAILS --config dist/server/wrangler.json
```

6. Verifique `/api/health` no host público, abra o painel no host administrativo e teste upload, preview e publicação. O mesmo caminho `/admin` no host público deve retornar 404. Mantenha previews do Worker desativados. Para trocar por domínio próprio, ajuste as duas origens, gere os dois builds, ajuste o hostname da política Access antes do tráfego e preserve os bindings. Não exponha o Worker administrativo por outro hostname. [Configuração do Access para Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).

A CI no GitHub roda verificações locais e dry run. Depois de configurar o painel e seus secrets, é possível publicar usando o workflow manual **Publicar na Cloudflare**. No ambiente `production` do repositório, configure as variáveis `CF_*` e `CLOUDFLARE_ACCOUNT_ID`, registre `CLOUDFLARE_API_TOKEN` como secret e restrinja o ambiente à branch de lançamento. Habilite aprovação do ambiente se disponível. Use um token limitado à conta e às permissões dos Workers e do D1 necessários. O workflow só publica após execução manual e sucesso da CI. Mantenha tokens, configs geradas e dados exportados fora do repositório.

## Backup e restauração

Use rclone com credencial R2 S3 restrita ao bucket e mantenha as chaves fora do Git. Pause operações administrativas durante a captura para alinhar D1 e R2. Execute em horário de baixa demanda. O D1 pode bloquear consultas durante a exportação. [Importação e exportação do D1](https://developers.cloudflare.com/d1/best-practices/import-export-data/).

```sh
./scripts/cloud-backup.sh .wrangler.deploy.json r2:nosso-lar-photos /caminho/seguro/backups
```

O script exporta D1 em SQL e copia os objetos sob `photos/`. Confira `SHA256SUMS`, copie o diretório para um armazenamento criptografado independente e teste periodicamente a recuperação. É possível executar o backup em um timer systemd no seu host operacional, com diretório de trabalho no checkout e credenciais restritas. Evite chamadas contínuas de inventário e estabeleça retenção somente depois de confirmar a recuperação.

Para restaurar, crie **outra** base e **outro** bucket e gere uma configuração para esses destinos. Valide os hashes antes de importar. A exportação completa inclui esquema e dados, portanto use um D1 vazio. Confirme as migrations registradas, a contagem de anúncios e a entrega de fotos com um Worker de ensaio antes de apontar os hostnames de produção para a nova base.

```sh
(cd "$BACKUP" && sha256sum --check SHA256SUMS)
rclone copy "$BACKUP/photos" r2:nosso-lar-restore/photos
npx wrangler d1 execute DB --config .wrangler.deploy.json --remote --file "$BACKUP/d1.sql"
npx wrangler d1 migrations list DB --config .wrangler.deploy.json --remote
```

Se houver arquivos órfãos, faça backup, pause escritas e compare os diretórios `photos/<chave>/` com `SELECT DISTINCT key FROM property_images`. Revise o plano de remoção antes de usar qualquer comando de exclusão. Uma foto pode estar ligada a vários imóveis.

## Migração opcional do PostgreSQL

Preserve a instalação anterior e o backup completo. Trabalhe com a base antiga em modo leitura durante a exportação, e copie as fotografias de um snapshot correspondente do volume legado. O arquivo SQL de exportação lê apenas proprietários, imóveis e referências de fotos. A autenticação é reconfigurada no Access e as antigas tabelas de contas e sessões ficam na base anterior.

```sh
umask 077
# No checkout da versão Docker, usando o script SQL do novo checkout.
docker compose exec -T db psql -qXAt -v ON_ERROR_STOP=1 -U catalog -d catalog \
  < /caminho/novo/scripts/legacy-export.sql > /diretorio/privado/catalogo-legado.json

# No checkout Astro. O terceiro argumento precisa ser um diretório novo.
node scripts/legacy-import.mjs /diretorio/privado/catalogo-legado.json \
  /diretorio/privado/fotos-legadas /diretorio/privado/staging

# Aponte a configuração para uma base e um bucket novos e vazios.
npx wrangler d1 migrations apply DB --config .wrangler.deploy.json --remote
rclone copy /diretorio/privado/staging/photos r2:nosso-lar-import/photos
npx wrangler d1 execute DB --config .wrangler.deploy.json --remote \
  --file /diretorio/privado/staging/catalog.sql
```

O conversor offline usa as fotos `<key>/full.webp` para gerar JPEGs e mantém IDs, slugs, montagem de capas, ordem e estados do catálogo. Confira no ensaio a mesma quantidade de imóveis, referências e fotos. Verifique amostras de rascunhos, anúncios publicados e endereços privados. Em caso de falha, preserve o legado e repita com novos destinos vazios.
