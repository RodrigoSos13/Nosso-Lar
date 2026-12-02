import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { propertyInclude } from "@/lib/properties";
import { PropertyForm, type Values } from "../../property-form";
import { PhotoEditor } from "../../photo-editor";
import { PropertyControls } from "../../property-controls";
export const metadata = { title: "Editar imóvel" };

export default async function EditProperty({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; duplicated?: string }>;
}) {
  await requireAdmin();
  const [{ id }, flags] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const property = await db.property.findUnique({ where: { id }, include: propertyInclude });
  if (!property) notFound();
  const initial: Values = {
    title: property.title,
    description: property.description,
    type: property.type,
    district: property.district,
    city: property.city,
    state: property.state,
    address: property.address ?? "",
    postalCode: property.postalCode ?? "",
    showAddress: property.showAddress,
    rentCents: (property.rentCents / 100).toFixed(2).replace(".", ","),
    depositCents:
      property.depositCents == null
        ? ""
        : (property.depositCents / 100).toFixed(2).replace(".", ","),
    area: property.area?.toString() ?? "",
    bedrooms: String(property.bedrooms),
    bathrooms: String(property.bathrooms),
    parking: String(property.parking),
    features: property.features.join("\n"),
    utilities: property.utilities ?? "",
    terms: property.terms ?? "",
    ownerName: property.owner.name,
    whatsapp: property.owner.whatsapp,
    availability: property.availability,
    publication: property.publication,
  };
  return (
    <main id="conteudo" className="shell admin-shell edit-shell">
      <nav aria-label="Caminho da página" className="breadcrumb">
        <Link href="/admin">Painel</Link>
        <span>/</span>
        <span>Editar imóvel</span>
      </nav>
      <div className="admin-heading">
        <div>
          <p className="category">REF. {property.reference}</p>
          <h1>{property.title}</h1>
        </div>
      </div>
      {flags.created && (
        <p className="notice" role="status">
          Imóvel cadastrado. Você já pode adicionar fotografias.
        </p>
      )}
      {flags.duplicated && (
        <p className="notice" role="status">
          Cópia criada como rascunho.
        </p>
      )}
      <PropertyControls
        id={id}
        slug={property.slug}
        publication={property.publication}
        availability={property.availability}
      />
      <PhotoEditor
        key={id}
        id={id}
        initial={property.images.map(({ id, key, alt, cover }) => ({ id, key, alt, cover }))}
      />
      <PropertyForm
        key={`${id}-${property.publication}-${property.availability}`}
        id={id}
        initial={initial}
      />
    </main>
  );
}
