# Nosso Lar

- Use Next.js App Router, TypeScript strict e Server Components por padrão. A interface é pt-BR. Use identificadores técnicos em inglês.
- Consulte docs/arquitetura.md e README.md. Use Prisma para persistência, Zod nas fronteiras e centavos inteiros para dinheiro.
- Mantenha disponibilidade independente de publicação. Filtre anúncios públicos no servidor e só exponha o endereço quando autorizado.
- Valide o papel de administrador em cada mutação, preview e upload. Mantenha fotos privadas até serem referenciadas por um anúncio público.
- Versione migrations. Execute npm run generate, npm run typecheck, npm run lint, npm test e npm run e2e conforme o ambiente.
- Seeds são explícitos e proibidos em produção. Nunca registre credenciais ou execute deploy sem autorização.
