import type { Listing, User } from "@/lib/store";

type Verification = { id: string; kind: string; status: string; reraId: string; documents: string[]; reason: string };
export function AdminPropertyReview({ listing, owner, verifications }: { listing: Listing; owner?: User; verifications: Verification[] }) {
  const fields: [string, string | number][] = [
    ["Property type", listing.propertyType], ["City", listing.city], ["Locality", listing.locality],
    ["Full address", listing.address], ["Price", "₹" + listing.price.toLocaleString("en-IN")],
    ["Bedrooms", listing.bedrooms], ["Bathrooms", listing.bathrooms],
    ["Carpet area", listing.carpetArea + " sq ft"], ["Super area", listing.superArea + " sq ft"],
    ["Possession", listing.possessionStatus], ["RERA ID", listing.reraId || "Not provided"],
    ["Amenities", listing.amenities.join(", ") || "None"], ["Private listing", listing.privateListing ? "Yes" : "No"],
    ["Price on request", listing.priceOnRequest ? "Yes" : "No"], ["Status", listing.status],
    ["Created", listing.createdAt], ["Last updated", listing.updatedAt],
    ["Latitude", listing.latitude ?? "Not provided"], ["Longitude", listing.longitude ?? "Not provided"]
  ];
  return <section className="admin-property-review">
    <h3>{listing.title}</h3>
    <p>{listing.description}</p>
    <h4>Property details</h4>
    <dl className="review-fields">{fields.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <h4>Property photos</h4>
    <div className="review-photos">{listing.images.map((url,i) => <a key={url + i} href={url} target="_blank" rel="noreferrer"><img src={url} alt={"Property photo " + (i+1)} /></a>)}</div>
    <h4>Floor plans</h4>{listing.floorPlans.length ? listing.floorPlans.map((url,i) => <p key={url+i}><a href={url} target="_blank" rel="noreferrer">Open floor plan {i+1}</a></p>) : <p>None submitted</p>}
    <h4>Videos</h4>{listing.videos.length ? listing.videos.map((url,i) => <p key={url+i}><a href={url} target="_blank" rel="noreferrer">Open video {i+1}</a></p>) : <p>None submitted</p>}
    <h4>Owner details</h4><p>{owner?.name || "Unknown owner"} · {owner?.email} · {owner?.phone}</p>
    <p>Seller verification: {owner?.verified ? "Verified" : "Not verified"}</p>
    {verifications.map(v => <div key={v.id}><p>{v.kind} · {v.status} · RERA {v.reraId || "Not provided"}</p>{v.reason && <p>{v.reason}</p>}
      {v.documents.map((url,i) => <p key={url+i}><a href={url} target="_blank" rel="noreferrer">Review verification document {i+1}</a></p>)}</div>)}
    {listing.adminFeedback && <p>Previous feedback: {listing.adminFeedback}</p>}
    {listing.rejectionReason && <p>Previous rejection: {listing.rejectionReason}</p>}
  </section>;
}
