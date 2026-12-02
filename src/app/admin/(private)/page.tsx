import Link from "next/link";
import { Building2, Plus, Pencil } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { money, publicationLabels } from "@/lib/catalog";
import { Status } from "@/components/property-card";
import { Button } from "@/components/ui/button";
export const metadata = { title: "Painel administrativo" };

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  await requireAdmin();
  const [{ deleted }, properties] = await Promise.all([
    searchParams,
    db.property.findMany({
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        district: true,
        city: true,
        rentCents: true,
        publication: true,
        availability: true,
        updatedAt: true,
      },
    }),
  ]);
  const metrics = [
    ["Total", properties.length],
    ["Disponíveis", properties.filter((item) => item.availability === "AVAILABLE").length],
    ["Em negociação", properties.filter((item) => item.availability === "NEGOTIATING").length],
    ["Alugados", properties.filter((item) => item.availability === "RENTED").length],
    ["Não publicados", properties.filter((item) => item.publication !== "PUBLISHED").length],
  ] as const;
  return (
    <main id="conteudo" className="shell admin-shell">
      <div className="admin-heading">
        <div>
          <p className="category">ADMINISTRAÇÃO</p>
          <h1>Seus imóveis</h1>
        </div>
        <Button asChild>
          <Link href="/admin/imoveis/novo">
            <Plus size={18} /> Cadastrar imóvel
          </Link>
        </Button>
      </div>
      {deleted && (
        <p className="notice" role="status">
          Imóvel excluído.
        </p>
      )}
      <dl className="metrics">
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <section className="admin-list">
        <h2>Últimas alterações</h2>
        {properties.length ? (
          <ul>
            {properties.map((item) => (
              <li key={item.id}>
                <div className="admin-row-title">
                  <Building2 size={22} />
                  <div>
                    <h3>
                      <Link href={`/admin/imoveis/${item.id}`}>{item.title}</Link>
                    </h3>
                    <p>
                      {item.district}, {item.city} · {money(item.rentCents)}/mês
                    </p>
                  </div>
                </div>
                <div className="admin-row-state">
                  <Status value={item.availability} />
                  <span>{publicationLabels[item.publication]}</span>
                </div>
                <time dateTime={item.updatedAt.toISOString()}>
                  {new Intl.DateTimeFormat("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "short",
                    timeZone: "America/Santarem",
                  }).format(item.updatedAt)}
                </time>
                <Button asChild variant="outline" className="icon-button">
                  <Link href={`/admin/imoveis/${item.id}`} aria-label={`Editar ${item.title}`}>
                    <Pencil size={17} />
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Nenhum imóvel cadastrado.</p>
        )}
      </section>
    </main>
  );
}
