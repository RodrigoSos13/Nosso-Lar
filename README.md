# Nosso Lar

Catálogo imobiliário para aluguel em Itaituba, Pará. Visitantes pesquisam imóveis, abrem galerias, compartilham anúncios e falam com proprietários pelo WhatsApp. O painel administrativo usa Cloudflare Access.

A branch `refactor/cloudflare-serverless` usa Astro, React, TypeScript, Tailwind, shadcn/ui, Lucide, Drizzle, Cloudflare Workers, D1 e R2. A versão Docker/PostgreSQL permanece na branch original.

## Executar localmente

Use Node.js 24.11 ou superior na linha 24 e npm. O Wrangler emula D1 e R2 sem usar recursos da sua conta.

```sh
npm ci
npm run db:local
npm run dev
```

A primeira execução mostra um catálogo vazio. Para abrir uma demonstração isolada com imóveis fictícios e fotos, rode em outro terminal, com a porta 3100 livre:

```sh
npm run build
node scripts/test-worker.mjs
```

A demonstração fica em `http://localhost:3100` e perde os dados ao encerrar. A suíte de navegador testa o painel local com um JWT assinado por uma chave efêmera. O painel de produção usa os e-mails autorizados no Access.

## Verificar

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install --with-deps chromium
npm run e2e
npx wrangler deploy --config dist/server/wrangler.json --dry-run
```

O GitHub Actions executa as mesmas etapas de validação antes de qualquer decisão de publicação. Consulte a [arquitetura](docs/arquitetura.md) e o [guia Cloudflare](docs/operacao.md) para configurar Workers, Access, backup e eventual migração dos dados PostgreSQL.
