export default function Loading() {
  return (
    <main id="conteudo" className="shell loading" role="status">
      <p>Carregando imóveis…</p>
      <div className="property-grid" aria-hidden="true">
        <div />
        <div />
        <div />
      </div>
    </main>
  );
}
