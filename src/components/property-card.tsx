import Link from "next/link";
import Image from "next/image";
import { Bath, BedDouble, CarFront, House, MapPin, Maximize } from "lucide-react";
import { availabilityLabels, money, propertyTypes } from "@/lib/catalog";
import type { Listing } from "@/lib/properties";
import { absoluteUrl } from "@/lib/site";
import { Share } from "@/components/share";

export function Status({ value }: { value: keyof typeof availabilityLabels }) {
  return (
    <span className={`status status-${value.toLowerCase()}`}>
      <span aria-hidden="true" />
      {availabilityLabels[value]}
    </span>
  );
}
export function Amenities({
  property,
}: {
  property: Pick<Listing, "bedrooms" | "bathrooms" | "area" | "parking">;
}) {
  return (
    <ul className="amenities">
      {property.bedrooms > 0 && (
        <li>
          <BedDouble size={17} />
          {property.bedrooms} {property.bedrooms === 1 ? "quarto" : "quartos"}
        </li>
      )}
      {property.bathrooms > 0 && (
        <li>
          <Bath size={17} />
          {property.bathrooms} {property.bathrooms === 1 ? "banheiro" : "banheiros"}
        </li>
      )}
      {property.area != null && (
        <li>
          <Maximize size={16} />
          {property.area} m²
        </li>
      )}
      {property.parking > 0 && (
        <li>
          <CarFront size={17} />
          {property.parking} {property.parking === 1 ? "vaga" : "vagas"}
        </li>
      )}
    </ul>
  );
}

export function PropertyCard({
  property,
  priority = false,
}: {
  property: Listing;
  priority?: boolean;
}) {
  const path = `/imoveis/${property.slug}`;
  const photo = property.images[0];
  return (
    <article className="property-card">
      <div className="card-photo">
        {photo ? (
          <Image
            src={`/media/${photo.key}/card`}
            alt={photo.alt}
            fill
            unoptimized
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
          />
        ) : (
          <div className="photo-placeholder">
            <House size={36} />
            <span>Sem fotografias</span>
          </div>
        )}
        <div className="card-status">
          <Status value={property.availability} />
        </div>
        <Share title={property.title} url={absoluteUrl(path)} compact />
      </div>
      <div className="card-body">
        <p className="category">
          {propertyTypes[property.type]}
          {property.demo && " · Demonstração"}
        </p>
        <h3>
          <Link href={path} className="card-link">
            {property.title}
          </Link>
        </h3>
        <p className="location">
          <MapPin size={16} />
          {property.district}, {property.city} – {property.state}
        </p>
        <Amenities property={property} />
        <p className="card-price">
          <strong>{money(property.rentCents)}</strong>
          <span> / mês</span>
        </p>
      </div>
    </article>
  );
}
