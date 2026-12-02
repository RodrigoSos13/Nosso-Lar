import { Brand } from "@/components/brand";

export function PublicHeader() {
  return (
    <header className="site-header">
      <div className="shell header-row">
        <Brand />
        <nav aria-label="Navegação principal">
          <a href="/#catalogo">Catálogo</a>
          <a href="/#contato">Contato</a>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="site-footer" id="contato">
      <div className="shell footer-row">
        <Brand />
        <p>Para falar com o proprietário, abra o anúncio do imóvel.</p>
        <a href="/#catalogo">Ver catálogo</a>
      </div>
    </footer>
  );
}
