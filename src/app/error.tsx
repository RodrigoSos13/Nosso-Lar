"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="conteudo" className="shell empty error-page">
      <h1>Não foi possível carregar esta página</h1>
      <p>Tente novamente em instantes.</p>
      <Button onClick={reset}>Tentar novamente</Button>
    </main>
  );
}
