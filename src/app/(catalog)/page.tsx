import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  House,
  KeyRound,
  Search,
  SlidersHorizontal,
  MapPin,
  LayoutGrid,
} from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/public-layout";
import { PropertyCard } from "@/components/property-card";
import { Button } from "@/components/ui/button";
import { availabilityLabels, filtersSchema, propertyTypes } from "@/lib/catalog";
import { listProperties } from "@/lib/properties";

export const dynamic = "force-dynamic";
const localTitle = "Imóveis para alugar em Itaituba, PA";
const localDescription =
  "Confira casas, apartamentos e kitnets para alugar em Itaituba, Pará. Consulte fotos, bairros e valores e fale com o proprietário.";
export const metadata = {
  title: localTitle,
  description: localDescription,
  alternates: { canonical: "/" },
  openGraph: {
    title: localTitle,
    description: localDescription,
    locale: "pt_BR",
    type: "website",
    url: "/",
  },
};

const types = [
  { value: "", label: "Todos os imóveis", Icon: LayoutGrid },
  { value: "HOUSE", label: "Casas", Icon: House },
  { value: "APARTMENT", label: "Apartamentos", Icon: Building2 },
  { value: "STUDIO", label: "Kitnets", Icon: KeyRound },
];

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filters = filtersSchema.parse(params);
  const properties = await listProperties(filters);
  const advancedFilters =
    filters.min !== null ||
    filters.max !== null ||
    filters.rooms !== null ||
    filters.status !== "AVAILABLE";
  const filtered = Boolean(filters.q || filters.type || advancedFilters);
  function typeLink(type: string) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params))
      if (typeof value === "string" && key !== "type" && value) query.set(key, value);
    if (type) query.set("type", type);
    return `/${query.size ? "?" + query : ""}#catalogo`;
  }

  return (
    <>
      <PublicHeader />
      <main id="conteudo">
        <section className="shell hero">
          <div className="hero-copy">
            <span className="eyebrow">
              <MapPin size={15} /> CATÁLOGO DE ALUGUEL
            </span>
            <h1>
              Encontre seu
              <br />
              próximo <em>lar.</em>
            </h1>
            <p>
              Casas, apartamentos e kitnets para alugar em Itaituba, PA. Conheça os imóveis e fale
              direto com o proprietário.
            </p>
          </div>
          <picture className="hero-image">
            <source media="(max-width: 679px)" srcSet="/demo/hero-mobile.webp" />
            <Image
              src="/demo/property-0.webp"
              alt="Fachada ilustrativa de uma casa térrea com jardim"
              fill
              sizes="(max-width: 679px) calc(100vw - 2rem), (max-width: 1280px) 55vw, 690px"
              loading="eager"
              fetchPriority="high"
            />
          </picture>
        </section>
        <section id="catalogo" className="shell catalog">
          <form className="search-panel" action="/#catalogo" method="get">
            <div className="search-line">
              <label className="search-input">
                <Search size={21} />
                <input
                  name="q"
                  defaultValue={filters.q}
                  aria-label="Buscar por título, bairro ou cidade"
                  placeholder="Título, bairro ou cidade"
                />
              </label>
              <Button className="search-button" type="submit">
                Buscar imóveis
              </Button>
            </div>
            <details
              className="filter-panel"
              open={advancedFilters || filters.sort !== "recent" ? true : undefined}
            >
              <summary>
                <SlidersHorizontal size={17} /> Filtros e ordenação
              </summary>
              <div className="filter-fields">
                <label>
                  Tipo
                  <select name="type" defaultValue={filters.type ?? ""}>
                    <option value="">Todos</option>
                    {Object.entries(propertyTypes).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Preço mínimo (R$)
                  <input
                    name="min"
                    inputMode="decimal"
                    defaultValue={typeof params.min === "string" ? params.min : ""}
                    placeholder="Sem mínimo"
                  />
                </label>
                <label>
                  Preço máximo (R$)
                  <input
                    name="max"
                    inputMode="decimal"
                    defaultValue={typeof params.max === "string" ? params.max : ""}
                    placeholder="Sem máximo"
                  />
                </label>
                <label>
                  Quartos
                  <select name="rooms" defaultValue={filters.rooms ?? ""}>
                    <option value="">Qualquer</option>
                    <option value="0">Sem quarto separado</option>
                    <option value="1">1 quarto</option>
                    <option value="2">2 quartos</option>
                    <option value="3">3 ou mais</option>
                  </select>
                </label>
                <label>
                  Disponibilidade
                  <select name="status" defaultValue={filters.status}>
                    {Object.entries(availabilityLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                    <option value="all">Todas</option>
                  </select>
                </label>
                <label>
                  Ordenar por
                  <select name="sort" defaultValue={filters.sort}>
                    <option value="recent">Mais recentes</option>
                    <option value="oldest">Mais antigos</option>
                    <option value="price-asc">Menor preço</option>
                    <option value="price-desc">Maior preço</option>
                  </select>
                </label>
              </div>
              <div className="filter-actions">
                <Button type="submit" variant="outline">
                  Aplicar filtros
                </Button>
                {filtered && <Link href="/#catalogo">Limpar filtros</Link>}
              </div>
            </details>
          </form>
          <nav aria-label="Tipos de imóvel" className="category-nav">
            {types.map(({ value, label, Icon }) => (
              <Link
                key={value}
                href={typeLink(value)}
                aria-current={(filters.type ?? "") === value ? "page" : undefined}
              >
                <Icon size={17} />
                {label}
              </Link>
            ))}
          </nav>
          <div className="section-heading">
            <div>
              <h2>Imóveis para alugar</h2>
              <p>
                {properties.length}{" "}
                {properties.length === 1 ? "imóvel encontrado" : "imóveis encontrados"}
              </p>
            </div>
          </div>
          {properties.length > 0 ? (
            <div className="property-grid">
              {properties.map((property, i) => (
                <PropertyCard key={property.slug} property={property} priority={i === 0} />
              ))}
            </div>
          ) : (
            <div className="empty">
              <House size={30} />
              <h3>
                {filtered
                  ? "Nenhum imóvel corresponde aos filtros"
                  : "Nenhum imóvel disponível no momento"}
              </h3>
              {filtered && (
                <Button asChild variant="outline">
                  <Link href="/#catalogo">Limpar filtros</Link>
                </Button>
              )}
            </div>
          )}
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
