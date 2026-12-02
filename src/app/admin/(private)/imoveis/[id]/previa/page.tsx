import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { propertyInclude } from "@/lib/properties";
import { PropertyDetail } from "@/components/property-detail";
import { Button } from "@/components/ui/button";
export const metadata = { title: "Prévia do anúncio" };
export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const property = await db.property.findUnique({ where: { id }, include: propertyInclude });
  if (!property) notFound();
  return (
    <main id="conteudo" className="shell detail">
      <div className="preview-bar">
        <p>Prévia privada do anúncio</p>
        <Button asChild variant="outline">
          <Link href={`/admin/imoveis/${id}`}>Voltar à edição</Link>
        </Button>
      </div>
      <PropertyDetail property={property} preview />
    </main>
  );
}
