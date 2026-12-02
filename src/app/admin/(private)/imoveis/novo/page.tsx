import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { PropertyForm } from "../../property-form";
export const metadata = { title: "Cadastrar imóvel" };
export default async function NewProperty() {
  await requireAdmin();
  return (
    <main id="conteudo" className="shell admin-shell edit-shell">
      <nav aria-label="Caminho da página" className="breadcrumb">
        <Link href="/admin">Painel</Link>
        <span>/</span>
        <span>Novo imóvel</span>
      </nav>
      <div className="admin-heading">
        <div>
          <h1>Cadastrar imóvel</h1>
          <p>Salve o anúncio para adicionar fotografias e abrir a prévia.</p>
        </div>
      </div>
      <PropertyForm
        id={null}
        initial={{
          type: "HOUSE",
          city: "Itaituba",
          state: "PA",
          bedrooms: "0",
          bathrooms: "1",
          parking: "0",
          availability: "AVAILABLE",
          publication: "DRAFT",
        }}
      />
    </main>
  );
}
