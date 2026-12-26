"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import type { Listing } from "@/lib/store";

export function SellerCreateListing({ listing }: { listing?: Listing }) {
  const router = useRouter();
  const [photos, setPhotos] = useState<string[]>(listing?.images || []);
  const [uploading, setUploading] = useState(false);
  async function uploadPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const data = new FormData(); data.set("file", file);
        const response = await fetch("/api/v1/media", { method: "POST", body: data });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Photo upload failed.");
        setPhotos(previous => [...previous, result.url]);
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Upload failed."); }
    finally { setUploading(false); }
  }
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amenities = String(form.get("amenities") || "").split(",").map(value => value.trim()).filter(Boolean);
    const body = {
      title: form.get("title"), description: form.get("description"), propertyType: form.get("propertyType"),
      city: form.get("city"), locality: form.get("locality"), address: form.get("address"),
      ...(form.get("latitude") && form.get("longitude") ? { latitude: Number(form.get("latitude")), longitude: Number(form.get("longitude")) } : {}),
      price: Number(form.get("price")), priceOnRequest: form.has("priceOnRequest"),
      privateListing: form.has("privateListing"), bedrooms: Number(form.get("bedrooms")),
      bathrooms: Number(form.get("bathrooms")), carpetArea: Number(form.get("carpetArea")),
      superArea: Number(form.get("superArea") || 0), amenities, possessionStatus: form.get("possessionStatus"),
      reraId: form.get("reraId") || "", images: photos, floorPlans: String(form.get("floorPlans") || "").split(/\s+/).filter(Boolean), videos: String(form.get("videos") || "").split(/\s+/).filter(Boolean),
    };
    const response = await fetch(listing ? `/api/v1/listings/${listing.id}` : "/api/v1/listings", { method: listing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    if (response.ok && (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "review") {
      const submitResponse = await fetch("/api/v1/listings/" + result.data.id + "/submit", { method: "POST" });
      const submitted = await submitResponse.json();
      setMessage(submitResponse.ok ? "Submitted for admin approval. Your listing is not public yet." : "Draft saved. " + (submitted.message || "Submission failed."));
    } else {
      setMessage(response.ok ? "Listing saved as draft." : result.message);
    }
    if (response.ok) { if (!listing) { (event.target as HTMLFormElement).reset(); setPhotos([]); } router.refresh(); }
  }
  return <form className="dashboard-form" onSubmit={submit}>
    <h3>{listing ? "Edit listing" : "Add a listing"}</h3>
    <label>Title<input defaultValue={listing?.title} name="title" required minLength={5} /></label>
    <label>Description<textarea defaultValue={listing?.description} name="description" required minLength={20} rows={4} /></label>
    <div className="dashboard-grid">
      <label>Property type<select defaultValue={listing?.propertyType} name="propertyType"><option value="villa">Villa</option><option value="penthouse">Penthouse</option><option value="apartment">Apartment</option><option value="floor">Builder floor</option><option value="plot">Plot</option></select></label>
      <label>City<select defaultValue={listing?.city} name="city"><option>Gurugram</option><option>Delhi</option><option>Noida</option></select></label>
      <label>Locality<input defaultValue={listing?.locality} name="locality" required /></label>
      <label>Address<input defaultValue={listing?.address} name="address" required /></label>
      <label>Price in ₹<input defaultValue={listing?.price} name="price" type="number" min={50000000} required /></label>
      <label>Bedrooms<input defaultValue={listing?.bedrooms} name="bedrooms" type="number" min={0} required /></label>
      <label>Bathrooms<input defaultValue={listing?.bathrooms} name="bathrooms" type="number" min={0} required /></label>
      <label>Carpet area sq ft<input defaultValue={listing?.carpetArea} name="carpetArea" type="number" min={1} required /></label>
      <label>Super area sq ft<input defaultValue={listing?.superArea} name="superArea" type="number" min={0} /></label>
      <label>Possession<select defaultValue={listing?.possessionStatus} name="possessionStatus"><option>Ready to move</option><option>Under construction</option></select></label>
      <label>Latitude<input name="latitude" type="number" step="any" min={-90} max={90} defaultValue={listing?.latitude} /></label><label>Longitude<input name="longitude" type="number" step="any" min={-180} max={180} defaultValue={listing?.longitude} /></label><label>RERA ID<input defaultValue={listing?.reraId} name="reraId" /></label>
      <label>Property photos<input type="file" accept="image/jpeg,image/png" multiple disabled={uploading} onChange={e => uploadPhotos(e.target.files)} /></label><div className="listing-photo-previews">{photos.map((url,index) => <div key={url}><img src={url} alt={"Property photo " + (index+1)} width={120} /><button type="button" onClick={() => setPhotos(previous => previous.filter((_,i) => i !== index))}>Remove</button></div>)}</div><label>Floor plan URLs<textarea name="floorPlans" defaultValue={listing?.floorPlans.join(" ")} /></label><label>Video URLs<textarea name="videos" defaultValue={listing?.videos.join(" ")} /></label>
      <MediaUpload /><label>Amenities<textarea name="amenities" defaultValue={listing?.amenities.join(", ")} placeholder="Pool, Garden, Parking" /></label>
    </div>
    <label className="checkbox-label"><input name="priceOnRequest" type="checkbox" defaultChecked={listing?.priceOnRequest} />Hide public price</label>
    <label className="checkbox-label"><input name="privateListing" type="checkbox" defaultChecked={listing?.privateListing} />Private Circle listing</label>
    <div className="listing-form-actions"><button className="button button-dark" type="submit" value="review" disabled={uploading || !photos.length}>Submit for approval</button> <button className="small-button" type="submit" value="draft" disabled={uploading || !photos.length}>Save draft</button></div>
    {message && <p role="status">{message}</p>}
  </form>;
}

export function SellerListingActions({ listingId }: { listingId: string }) {
  const [message, setMessage] = useState("");
  async function submit() {
    const response = await fetch(`/api/v1/listings/${listingId}/submit`, { method: "POST" });
    const result = await response.json();
    setMessage(response.ok ? "Submitted for admin approval." : result.message);
  }
  return <div><button type="button" onClick={submit} className="small-button">Submit for approval</button>{message && <span>{message}</span>}</div>;
}

export function AdminDecision({ listingId }: { listingId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  async function decide(decision: "APPROVE" | "REQUEST_CHANGES" | "REJECT") {
    if (decision !== "APPROVE" && !reason.trim()) {
      setMessage("Enter a reason for this decision.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/v1/admin/listings/" + encodeURIComponent(listingId) + "/decision", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reason: reason.trim() })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Decision failed.");
      setMessage("Updated to " + result.data.status);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="admin-actions">
    <label>Review reason (required for rejection or changes)
      <textarea value={reason} onChange={event => setReason(event.target.value)} maxLength={2000} />
    </label>
    <button type="button" disabled={busy} onClick={() => decide("APPROVE")}>Approve</button>
    <button type="button" disabled={busy} onClick={() => decide("REQUEST_CHANGES")}>Request changes</button>
    <button type="button" disabled={busy} onClick={() => decide("REJECT")}>Reject</button>
    <span role="status">{message}</span>
  </div>;
}

export function AdminManage({ kind, id, advisors }: { kind: "enquiries" | "viewings" | "verifications"; id: string; advisors?: {id:string;name:string}[] }) {
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = kind === "verifications" ? { verificationId: id, status: form.get("status"), reason: form.get("reason") } : { id, kind, status: form.get("status"), advisorId: form.get("advisorId") };
    const response = await fetch("/api/v1/admin/" + (kind === "verifications" ? "verifications" : "leads"), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    setMessage(response.ok ? "Updated." : result.message);
    if (response.ok) router.refresh();
  }
  return <form onSubmit={update}><select name="status">{(kind === "verifications" ? ["APPROVED", "REJECTED"] : ["NEW", "CONTACTED", "IN_PROGRESS", "CLOSED"]).map(s => <option key={s}>{s}</option>)}</select>{kind === "verifications" ? <input name="reason" placeholder="Review reason" /> : <select name="advisorId"><option value="">Unassigned</option>{advisors?.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}<button className="small-button">Update</button><span role="status">{message}</span></form>;
}

export function MediaUpload() {
  const [urls, setUrls] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  async function upload(file?: File) {
    if (!file) return;
    const data = new FormData(); data.set("file", file);
    const response = await fetch("/api/v1/media", { method: "POST", body: data });
    const result = await response.json();
    if (response.ok) { setUrls(v => [...v, result.url]); setMessage("Uploaded. Copy the URL into the appropriate field."); }
    else setMessage(result.message);
  }
  return <div><label>Upload photo, floor plan or video<input type="file" accept="image/jpeg,image/png,application/pdf,video/mp4" onChange={e => upload(e.target.files?.[0])} /></label><p role="status">{message}</p>{urls.map(url => <p key={url}><code>{url}</code> <button type="button" onClick={() => navigator.clipboard.writeText(url)}>Copy</button></p>)}</div>;
}
export function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const [message, setMessage] = useState("");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const r = await fetch("/api/v1/profile", { method: "PATCH", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ name: f.get("name"), phone: f.get("phone") }) });
    const result = await r.json(); setMessage(r.ok ? "Profile saved." : result.message);
  }
  return <form className="dashboard-form" onSubmit={save}><h2>Profile</h2><label>Name<input name="name" defaultValue={name} required /></label><label>Phone<input name="phone" defaultValue={phone} required /></label><button className="small-button">Save profile</button><p role="status">{message}</p></form>;
}
export function LifecycleActions({ id, status }: { id: string; status: string }) {
  const router = useRouter(); const [message, setMessage] = useState("");
  async function change(next: string) {
    if (!window.confirm("Change listing to " + next + "?")) return;
    const r = await fetch("/api/v1/listings/" + id + "/lifecycle", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ status: next }) });
    const result = await r.json(); setMessage(r.ok ? "Updated." : result.message); if (r.ok) router.refresh();
  }
  return <div>{status === "LIVE" && <button className="small-button" onClick={() => change("SOLD")}>Mark sold</button>} {["LIVE","DRAFT","IN_REVIEW","CHANGES_REQUESTED","REJECTED"].includes(status) && <button className="small-button" onClick={() => change("WITHDRAWN")}>Withdraw</button>}<span>{message}</span></div>;
}
export function VerificationForm() {
  const [message, setMessage] = useState("");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const file = f.get("document");
    if (!(file instanceof File) || !file.size) return;
    const upload = new FormData(); upload.set("file", file); upload.set("purpose", "verification");
    const u = await fetch("/api/v1/media", { method: "POST", body: upload }); const media = await u.json();
    if (!u.ok) { setMessage(media.message); return; }
    const r = await fetch("/api/v1/seller/verification", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ kind: f.get("kind"), reraId: f.get("reraId"), documents: [media.url] }) });
    const result = await r.json(); setMessage(r.ok ? "Verification submitted." : result.message);
  }
  return <form className="dashboard-form" onSubmit={save}><h2>Seller verification</h2><label>Seller type<select name="kind"><option value="owner">Owner</option><option value="broker">Broker</option></select></label><label>RERA ID<input name="reraId" /></label><label>Identity or ownership document<input name="document" type="file" accept="application/pdf,image/jpeg,image/png" required /></label><button className="small-button">Submit verification</button><p role="status">{message}</p></form>;
}

export function AdminListingControls({ listing }: { listing: Listing }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  async function change(method: string, body?: object) {
    const response = await fetch("/api/v1/admin/listings/" + listing.id + "/manage", { method, headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json();
    setMessage(response.ok ? "Updated." : result.message);
    if (response.ok) router.refresh();
  }
  function edit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    change("PATCH", { changes: { title: data.get("title"), description: data.get("description"), price: Number(data.get("price")), locality: data.get("locality"), address: data.get("address") } });
  }
  return <div><details><summary>Edit listing</summary><form className="dashboard-form" onSubmit={edit}>
    <label>Title<input name="title" defaultValue={listing.title} required /></label>
    <label>Description<textarea name="description" defaultValue={listing.description} required /></label>
    <label>Price in ₹<input name="price" type="number" min={50000000} defaultValue={listing.price} required /></label>
    <label>Locality<input name="locality" defaultValue={listing.locality} required /></label>
    <label>Address<input name="address" defaultValue={listing.address} required /></label>
    <button className="small-button">Save changes</button>
  </form></details>
  {listing.status === "LIVE" ? <button className="small-button" onClick={() => change("PATCH", { action: "UNPUBLISH" })}>Unpublish</button> : listing.approvedAt && listing.status === "WITHDRAWN" ? <button className="small-button" onClick={() => change("PATCH", { action: "PUBLISH" })}>Publish</button> : null}
  <button className="small-button" onClick={() => { if (window.confirm("Remove this listing from the marketplace?")) change("DELETE"); }}>Remove</button><span role="status">{message}</span></div>;
}

export function UserManage({ id, suspended }: { id: string; suspended: boolean }) {
  const router = useRouter(); const [message,setMessage] = useState("");
  async function toggle() {
    const response = await fetch("/api/v1/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: id, suspended: !suspended }) });
    const result = await response.json();
    setMessage(response.ok ? "Updated." : result.message);
    if (response.ok) router.refresh();
  }
  return <div><button className="small-button" onClick={toggle}>{suspended ? "Reactivate" : "Suspend"}</button><span role="status">{message}</span></div>;
}
