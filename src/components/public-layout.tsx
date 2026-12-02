import Link from "next/link";
import { Brand } from "@/components/brand";

export function PublicHeader() {
  return (
    <header className="site-header">
      <div className="shell header-row">
        <Brand />
        <nav aria-label="Navegação principal">
          <Link href="/#catalogo">Catálogo</Link>
          <Link href="/#contato">Contato</Link>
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
        <Link href="/#catalogo">Ver catálogo</Link>
      </div>
    </footer>
  );
}
