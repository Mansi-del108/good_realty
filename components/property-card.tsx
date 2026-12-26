import Link from "next/link";

export type Property = { title: string; location: string; city: string; price: string; details: string; image: string; tag?: string; slug: string };

export const properties: Property[] = [
  { title: "The Courtyard House", location: "Sector 42", city: "Gurugram", price: "₹12.8 Cr", details: "5 beds · 5,200 sq ft · Independent home", image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85", tag: "Preview listing", slug: "courtyard-house" },
  { title: "A quieter kind of penthouse", location: "Golf Course Road", city: "Gurugram", price: "₹9.6 Cr", details: "4 beds · 3,180 sq ft · Penthouse", image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85", tag: "Preview listing", slug: "golf-course-penthouse" },
  { title: "Light, space and a garden", location: "Sector 105", city: "Noida", price: "₹8.4 Cr", details: "4 beds · 4,450 sq ft · Villa", image: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85", tag: "Preview listing", slug: "sector-105-villa" },
];

export function PropertyCard({ property }: { property: Property }) {
  return <article className="property-card"><Link href={`/residences/${property.city.toLowerCase()}/${property.slug}`} className="property-image-wrap"><img className="property-image" src={property.image} alt={`${property.title}, a residence in ${property.location}, ${property.city}`} /><span className="image-arrow" aria-hidden="true">↗</span>{property.tag && <span className="property-tag">{property.tag}</span>}</Link><div className="property-info"><div><p className="eyebrow">{property.location} <span>·</span> {property.city}</p><Link className="property-title" href={`/residences/${property.city.toLowerCase()}/${property.slug}`}>{property.title}</Link><p className="property-details">{property.details}</p></div><span className="property-price">{property.price}</span></div></article>;
}
