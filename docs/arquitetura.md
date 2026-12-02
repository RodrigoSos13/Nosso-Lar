# Arquitetura serverless

## Migração

O plano preserva a branch original. Primeiro, reaproveita a interface pública e administrativa, CSS, componentes React, validação Zod e regras de disponibilidade. Depois, substitui Next.js por Astro SSR, Prisma/PostgreSQL por Drizzle/D1 e os volumes de fotos por R2. Por fim, testa a autorização, a consistência de dados, a mídia e o empacotamento local dos dois Workers.

## Aplicação

Os dois Workers usam o mesmo código e a mesma base D1, com origens distintas. O Worker público responde ao catálogo, SEO e mídia publicada. Rotas administrativas respondem com 404 nesse Worker. O administrativo requer Access e o próprio código verifica assinatura RS256, emissor, audiência, expiração, identidade e origem das operações de escrita. O endereço de e-mail permitido fica em secret. A autenticação do desenvolvimento usa chaves locais de teste e só funciona no modo local e em loopback.

Astro renderiza páginas e metadados Open Graph no servidor. React hidrata as ilhas de compartilhamento, galeria e gestão; os filtros públicos são links e formulários GET. O layout e os estilos reaproveitam a versão original. O catálogo, o sitemap e o acesso às fotos consultam o estado atual do D1. HTML administrativo recebe `private, no-store`. Bytes públicos de mídia, sob chaves imutáveis, podem ficar no cache interno por 24 horas, mas cada entrega revalida a publicação no banco. Após despublicar, o Worker deixa de entregar os bytes. Cópias já baixadas por terceiros permanecem com seus destinatários.

## Dados e fotos

As migrations em `migrations/` criam proprietários, imóveis e imagens, com chaves estrangeiras, estados validados, referências únicas e capa única por imóvel. Dinheiro permanece em centavos, datas em UTC ISO 8601. Criação e edição agrupam o proprietário e o imóvel em um batch D1. O limite de fotos é aplicado no SQL da anexação. Reordenação usa controle de revisão e batch atômico em vez de transações interativas do PostgreSQL.

O navegador orienta, redimensiona e recodifica a fotografia em quatro JPEGs. O Worker aplica limites de bytes e dimensões, aceita JPEG baseline de uma varredura, elimina marcadores APP/COM e recusa bytes anexados. A validação estrutural não executa decodificação completa. A prévia social é 1200 × 630 pixels. O R2 recebe objetos com chaves aleatórias em bucket privado. Gravações parciais confirmadas são removidas quando possível. Uma falha ambígua entre R2 e D1 pode deixar um objeto órfão sem acesso público. Cópias de anúncio podem compartilhar chaves, por isso a limpeza só deve acontecer com cópia de segurança, escritores pausados e comparação de referências.

Sharp é usado apenas em Node.js para testes, demonstração e conversão opcional do acervo legado.
