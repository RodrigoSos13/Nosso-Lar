import { cache } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { findPublished } from "@/lib/properties";
import { availabilityLabels, money, propertyTypes } from "@/lib/catalog";
import { absoluteUrl } from "@/lib/site";
import { PublicHeader, PublicFooter } from "@/components/public-layout";
import { PropertyDetail } from "@/components/property-detail";

export const dynamic = "force-dynamic";
const load = cache(findPublished);
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const property = await load(slug);
  if (!property) return { robots: { index: false, follow: false } };
  const cover = property.images.find((photo) => photo.cover) ?? property.images[0];
  const url = absoluteUrl(`/imoveis/${slug}`);
  const title = `${property.title} em ${property.city}, ${property.state} · ${money(property.rentCents)}/mês`;
  const description = `${property.district}, ${property.city} – ${property.state}. ${availabilityLabels[property.availability]}. ${property.description.slice(0, 145)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: property.demo ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      url,
      siteName: "Nosso Lar",
      locale: "pt_BR",
      type: "website",
      images: cover
        ? [
            {
              url: absoluteUrl(`/media/${cover.key}/social`),
              alt: cover.alt,
              width: 1200,
              height: 630,
              type: "image/jpeg",
            },
          ]
        : [],
    },
  };
}

export default async function PropertyPage({ params }: Props) {
  const { slug } = await params;
  const property = await load(slug);
  if (!property) notFound();
  const url = absoluteUrl(`/imoveis/${slug}`);
  const structured = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: property.title,
    url,
    description: property.description,
    datePosted: property.publishedAt?.toISOString(),
    image: property.images.map((photo) => absoluteUrl(`/media/${photo.key}/social`)),
    offers: {
      "@type": "Offer",
      price: (property.rentCents / 100).toFixed(2),
      priceCurrency: "BRL",
      businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
      availability:
        property.availability === "AVAILABLE"
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
    about: {
      "@type": "Place",
      name: propertyTypes[property.type],
      address: {
        "@type": "PostalAddress",
        addressLocality: property.city,
        addressRegion: property.state,
        addressCountry: "BR",
        ...(property.showAddress
          ? {
              streetAddress: property.address ?? undefined,
              postalCode: property.postalCode ?? undefined,
            }
          : {}),
      },
    },
  };
  return (
    <>
      <PublicHeader />
      <main id="conteudo" className="shell detail">
        {!property.demo && (
          <script
            type="application/ld+json"
            nonce={(await headers()).get("x-nonce") ?? undefined}
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(structured).replaceAll("<", "\\u003c"),
            }}
          />
        )}
        <nav aria-label="Caminho da página" className="breadcrumb">
          <Link href="/#catalogo">Catálogo</Link>
          <span>/</span>
          <span>{propertyTypes[property.type]}</span>
        </nav>
        <PropertyDetail property={property} />
      </main>
      <PublicFooter />
    </>
  );
}
