import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { adminSession } from "@/lib/admin";
import { LoginForm } from "./login-form";
export const metadata = { title: "Acesso administrativo" };
export default async function Login() {
  if (await adminSession()) redirect("/admin");
  return (
    <main id="conteudo" className="login-shell">
      <Brand />
      <section className="login-card">
        <h1>Acesso administrativo</h1>
        <p>Entre para gerenciar seus anúncios.</p>
        <LoginForm />
        <Link href="/">Voltar ao catálogo</Link>
      </section>
    </main>
  );
}
