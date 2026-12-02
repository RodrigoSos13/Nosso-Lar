import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return (
    <main id="conteudo" className="shell empty error-page">
      <h1>Página não encontrada</h1>
      <Button asChild>
        <Link href="/">Ver catálogo</Link>
      </Button>
    </main>
  );
}
