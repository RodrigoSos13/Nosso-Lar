import Link from "next/link";
import { Brand } from "@/components/brand";
import { requireAdmin } from "@/lib/admin";
import { SignOut } from "./sign-out";
export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className="site-header">
        <div className="shell header-row">
          <Brand />
          <nav aria-label="Administração">
            <Link href="/admin">Painel</Link>
            <SignOut />
          </nav>
        </div>
      </header>
      {children}
    </>
  );
}
