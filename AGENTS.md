# Nosso Lar

- Trabalhe com Astro, React para interatividade, TypeScript strict e interface pt-BR. Preserve a identidade visual.
- Use Drizzle e migrations SQLite no D1. No D1, operações atômicas precisam de SQL condicional ou D1 batch.
- Preserve disponibilidade independente de publicação, slugs estáveis e valores em centavos. Endereços privados, rascunhos e mídia privada exigem verificações no servidor.
- O Worker público não tem acesso administrativo pela interface. No Worker administrativo, valide JWT do Access, identidade e origem dos envios. O modo local não deve ser publicado.
- Não use Sharp no runtime; o processamento Node é exclusivo de ferramentas offline e testes.
- Execute npm run typecheck, npm run lint, npm test, npm run build e npm run e2e. Não crie recursos remotos nem faça deploy sem autorização.
