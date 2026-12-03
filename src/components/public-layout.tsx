import { Brand } from "@/components/brand";

export function PublicHeader() {
  return (
    <header className="site-header">
      <div className="shell header-row">
        <Brand />
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="site-footer">
      <p className="shell">Nosso Lar · Itaituba, PA</p>
    </footer>
  );
}
