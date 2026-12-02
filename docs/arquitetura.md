# Arquitetura

1. Fundação com Node 24, App Router, Prisma 7 e PostgreSQL 18. O banco guarda valores em centavos, distingue disponibilidade de publicação e relaciona proprietários, anúncios e fotos.
2. Catálogo renderizado no servidor, filtros por URL e componentes cliente para galeria e compartilhamento. Verde-floresta, Manrope, tipografia editorial e fotografias com proporção uniforme.
3. Painel protegido no servidor com Better Auth. Páginas e operações privadas exigem o papel administrativo. Uploads são autenticados e passam por validação e conversão antes de se tornarem públicos.
4. WhatsApp via Click to Chat, URLs canônicas, Open Graph e sitemap. Consultas dinâmicas refletem mudanças do painel e evitam guardar versões desatualizadas de anúncios.
5. Caddy termina TLS. PostgreSQL e mídia persistem em volumes separados. A implantação, as migrations e a recuperação são documentadas e verificadas separadamente.

Os módulos de regras, persistência, autenticação e armazenamento ficam em `src/lib`. As páginas públicas e privadas usam a mesma aplicação. A modelagem aceita vários proprietários com administração centralizada.
