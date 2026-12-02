import Link from "next/link";
import { Check, MapPin, MessageCircle } from "lucide-react";
import { Gallery } from "@/components/gallery";
import { Share } from "@/components/share";
import { Amenities, Status } from "@/components/property-card";
import { Button } from "@/components/ui/button";
import type { FullProperty } from "@/lib/properties";
import { canContact, money, propertyTypes, whatsappLink } from "@/lib/catalog";
import { absoluteUrl } from "@/lib/site";

export function PropertyDetail({
  property,
  preview = false,
}: {
  property: FullProperty;
  preview?: boolean;
}) {
  const url = absoluteUrl(`/imoveis/${property.slug}`);
  const contact =
    !preview && canContact(property.availability, property.demo)
      ? whatsappLink(property.owner.whatsapp, property.title, property.rentCents, url)
      : null;
  const hasAddress = property.showAddress && Boolean(property.address || property.postalCode);
  const location = [property.district, property.city, property.state].join(", ");
  const condition = property.demo
    ? "Anúncio fictício de demonstração."
    : property.availability === "RENTED"
      ? "Este imóvel já foi alugado."
      : property.availability === "NEGOTIATING"
        ? "Este imóvel está em negociação."
        : "Contato indisponível.";
  return (
    <>
      <div className="detail-heading">
        <div>
          <p className="category">
            {propertyTypes[property.type]} · Ref. {property.reference}
          </p>
          <h1>{property.title}</h1>
          <p className="location">
            <MapPin size={18} />
            {property.district}, {property.city} – {property.state}
          </p>
        </div>
        {!preview && <Share title={property.title} url={url} />}
      </div>
      <Gallery
        photos={property.images.map(({ key, alt, width, height }) => ({ key, alt, width, height }))}
      />
      <div className="detail-columns">
        <div className="detail-copy">
          <section>
            <h2>Sobre o imóvel</h2>
            <Amenities property={property} />
            <p className="preserve">{property.description}</p>
          </section>
          {property.features.length > 0 && (
            <section>
              <h2>Características</h2>
              <ul className="feature-list">
                {property.features.map((item) => (
                  <li key={item}>
                    <Check size={17} />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(property.utilities || property.terms || property.depositCents != null) && (
            <section>
              <h2>Condições do aluguel</h2>
              {property.depositCents != null && (
                <p>
                  <strong>Caução:</strong> {money(property.depositCents)}
                </p>
              )}
              {property.utilities && (
                <p className="preserve">
                  <strong>Água, energia e internet</strong>
                  <br />
                  {property.utilities}
                </p>
              )}
              {property.terms && (
                <p className="preserve">
                  <strong>Outras condições</strong>
                  <br />
                  {property.terms}
                </p>
              )}
            </section>
          )}
          <section>
            <h2>Localização</h2>
            <p>{location}</p>
            {hasAddress && (
              <p>
                {[property.address, property.postalCode ? `CEP ${property.postalCode}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            <Button asChild variant="outline">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hasAddress ? [property.address, location, property.postalCode].filter(Boolean).join(", ") : location)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MapPin size={16} /> Ver no mapa
              </a>
            </Button>
          </section>
        </div>
        <aside className="contact-card">
          <Status value={property.availability} />
          <p className="detail-price">
            <strong>{money(property.rentCents)}</strong> <span>/ mês</span>
          </p>
          {contact ? (
            <>
              <p>Fale com {property.owner.name} para saber mais ou combinar uma visita.</p>
              <Button asChild>
                <a href={contact} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={19} /> Falar pelo WhatsApp
                </a>
              </Button>
            </>
          ) : preview ? (
            <p>Prévia administrativa</p>
          ) : (
            <>
              <p>{condition}</p>
              <Button asChild variant="outline">
                <Link href="/#catalogo">Ver imóveis disponíveis</Link>
              </Button>
            </>
          )}
        </aside>
      </div>
      {contact && (
        <div className="mobile-contact">
          <p>
            <strong>{money(property.rentCents)}</strong>
            <span> / mês</span>
          </p>
          <Button asChild>
            <a href={contact} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={18} /> WhatsApp
            </a>
          </Button>
        </div>
      )}
    </>
  );
}
