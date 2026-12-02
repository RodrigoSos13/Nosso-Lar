# Nosso Lar

Catálogo de casas, apartamentos e kitnets para alugar. Visitantes pesquisam imóveis, examinam fotografias e falam com seus proprietários pelo WhatsApp. Administradores mantêm anúncios, disponibilidade e publicação a partir do painel em `/admin`.

## Desenvolvimento com Docker

Requer Docker Engine e Docker Compose v2. Execute a partir da raiz do repositório.

```sh
docker compose up --build
```

Abra [o catálogo local](http://localhost:3000) ou [o painel](http://localhost:3000/admin). A primeira inicialização aplica as migrations. O catálogo começa vazio e o código usa hot reload. Banco e fotos ficam em volumes persistentes. O catálogo de desenvolvimento escuta somente em loopback.

Para os anúncios fictícios, execute `docker compose exec app npm run seed`. As fotos ilustrativas são geradas para este projeto e os anúncios têm a identificação **Demonstração**. O seed roda por comando explícito em desenvolvimento e teste.

Para criar um administrador, execute o bloco abaixo no Bash, Fish ou Zsh. Substitua o e-mail e o nome pelos seus dados. Digite uma senha de 12 a 128 caracteres quando o terminal pedir. Os caracteres ficam ocultos.

```bash
bash -c '
  read -rs -p "Senha do administrador: " catalog_admin_password || exit 1
  printf "\n"
  printf "%s\n" "$catalog_admin_password" | docker compose exec -T app npm run admin:create -- "$@"
' -- 'admin@exemplo.com' 'Seu nome'
```

No painel, cadastre um rascunho, envie fotos, revise a prévia e publique. O estado **Alugado** mantém a URL publicada e desativa o contato. Use **Despublicar** ou **Arquivar** para retirar o anúncio do catálogo e do acesso público. A opção **Duplicar** cria um rascunho novo com as fotos e os dados do original.

Se o lockfile mudar durante o trabalho com Compose, execute `docker compose exec app npm ci` e reinicie o app para atualizar a dependência persistida. Para alterar a porta local, configure `DEV_PORT` e ajuste `BETTER_AUTH_URL` para a mesma origem.

## Desenvolvimento sem container da aplicação

Requer Node.js 24.11 ou superior na linha 24, npm e PostgreSQL. Configure `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` e, se necessário, `MEDIA_ROOT`. Ao usar comandos npm diretamente, exporte as variáveis no shell ou mantenha-as em um arquivo `.env`. Use `.env.example` para identificar as variáveis.

```sh
npm ci
npm run generate
npm run migrate
npm run dev
```

Em sistemas que detectam uma instalação global incompatível de libvips, rode a instalação com `SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm ci`.

## Configuração

| Variável             | Uso                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | URL PostgreSQL para execução direta. O Compose compõe a URL para sua rede interna.                                   |
| `POSTGRES_PASSWORD`  | Credencial PostgreSQL no Compose. Gere com `openssl rand -hex 24` em produção.                                       |
| `BETTER_AUTH_URL`    | Origem exata da aplicação. O Compose de produção define `https://${DOMAIN}`.                                         |
| `BETTER_AUTH_SECRET` | Segredo de sessão. Gere com `openssl rand -hex 32` em produção.                                                      |
| `MEDIA_ROOT`         | Diretório de armazenamento na execução direta. O Compose usa `/app/storage`.                                         |
| `DOMAIN`             | Host de produção sem esquema nem barra final.                                                                        |
| `ACME_EMAIL`         | E-mail operacional para o TLS automático do Caddy.                                                                   |
| `APP_IMAGE`          | Referência da imagem. Use uma tag por lançamento. O serviço de operações usa a mesma referência com sufixo `-tools`. |

## Arquitetura e migrations

A aplicação é um monólito Next.js App Router com React, TypeScript strict, Tailwind CSS, componentes shadcn/ui e ícones Lucide. PostgreSQL e Prisma armazenam anúncios, donos, sessões e referências de mídia. Better Auth autentica administradores, Zod valida entradas, e Sharp redimensiona imagens e remove metadados. Um proxy Caddy termina a conexão HTTPS.

- `src/app` reúne páginas públicas, painel, endpoints e metadados.
- `src/components` contém a interface compartilhada e os componentes interativos.
- `src/lib` contém regras, persistência, autenticação e armazenamento.
- `prisma` contém o schema e as migrations versionadas.
- `scripts` reúne seed, gestão de acesso, limpeza e recuperação.
- `tests` contém testes de regras, integração e navegação.

Para mudanças no schema, use `npx prisma migrate dev --name nome_da_mudanca` em desenvolvimento, revise o SQL e versione a migration. Em produção use `npm run migrate`, executado pelo serviço `migrate`. A documentação de decisões está em [Arquitetura](docs/arquitetura.md).

## Testes

```sh
npm run generate
npm run typecheck
npm run lint
npm test
npm run build
```

Para integração, use um PostgreSQL descartável já migrado e exporte `TEST_DATABASE_URL` apontando para ele. A ausência dessa variável faz o Vitest executar somente os testes unitários. Para Playwright, exporte `DATABASE_URL`, `BETTER_AUTH_SECRET`, `E2E_ADMIN_EMAIL` e `E2E_ADMIN_PASSWORD` no shell. No banco descartável, aplique as migrations, execute `npm run seed` e crie o administrador descartável pelo procedimento de entrada padrão. O Playwright sobe a compilação na porta 3100.

```sh
npm run build
npx playwright install --with-deps chromium
npm run e2e
```

O GitHub Actions executa tipagem, lint, Vitest com PostgreSQL, build, Playwright em dois tamanhos de tela e build Docker.

## Produção, atualização e recuperação

Consulte [Operação em VPS](docs/operacao.md) para configurar DNS, HTTPS, Caddy, atualizações, GHCR, backups e restauração. A topologia de produção é **Internet → Caddy → Next.js → PostgreSQL**. A fotografia otimizada permanece em volume persistente. O catálogo público é renderizado a partir dos dados atuais e oferece metadados específicos por anúncio. A renderização da prévia compartilhada depende do aplicativo de destino.

O formulário começa com Itaituba e PA, ambos editáveis. O upload aceita JPEG, PNG e WebP. Se o dispositivo gerar HEIC/HEIF, exporte a foto em JPEG antes de enviar.
