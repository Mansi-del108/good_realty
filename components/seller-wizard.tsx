"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Listing } from "@/lib/store";

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Gurugram: { lat: 28.4595, lng: 77.0266 },
  Delhi: { lat: 28.5672, lng: 77.21 },
  Noida: { lat: 28.5355, lng: 77.391 },
};

const STEPS = [
  "1. Basic Info",
  "2. Location",
  "3. Specifications",
  "4. Pricing",
  "5. RERA & Docs",
  "6. Media (8+ Photos)",
  "7. Amenities & Privacy",
  "8. Preview & Submit",
];

export function SellerWizard({
  listing,
  sellerVerified,
  onDone,
}: {
  listing?: Listing;
  sellerVerified: boolean;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState(listing?.title || "");
  const [description, setDescription] = useState(listing?.description || "");
  const [propertyType, setPropertyType] = useState<Listing["propertyType"]>(listing?.propertyType || "villa");
  const [city, setCity] = useState<"Gurugram" | "Delhi" | "Noida">(
    (listing?.city as "Gurugram" | "Delhi" | "Noida") || "Gurugram"
  );
  const [locality, setLocality] = useState(listing?.locality || "");
  const [address, setAddress] = useState(listing?.address || "");
  const [latitude, setLatitude] = useState(listing?.latitude !== undefined ? String(listing.latitude) : "");
  const [longitude, setLongitude] = useState(listing?.longitude !== undefined ? String(listing.longitude) : "");

  const [bedrooms, setBedrooms] = useState(String(listing?.bedrooms ?? 4));
  const [bathrooms, setBathrooms] = useState(String(listing?.bathrooms ?? 4));
  const [configuration, setConfiguration] = useState(listing?.configuration || "4 BHK + Staff");
  const [carpetArea, setCarpetArea] = useState(String(listing?.carpetArea ?? 3500));
  const [superArea, setSuperArea] = useState(String(listing?.superArea ?? 4200));
  const [furnishing, setFurnishing] = useState(listing?.furnishing || "Semi-furnished");
  const [possessionStatus, setPossessionStatus] = useState(listing?.possessionStatus || "Ready to move");

  const [price, setPrice] = useState(String(listing?.price ?? 50000000));
  const [priceOnRequest, setPriceOnRequest] = useState(Boolean(listing?.priceOnRequest));

  const [reraId, setReraId] = useState(listing?.reraId || "");
  const [noReraReason, setNoReraReason] = useState(listing?.noReraReason || "");

  const [images, setImages] = useState<string[]>(listing?.images || []);
  const [floorPlans, setFloorPlans] = useState<string[]>(listing?.floorPlans || []);
  const [videos, setVideos] = useState<string[]>(listing?.videos || []);

  const [amenitiesText, setAmenitiesText] = useState((listing?.amenities || []).join(", "));
  const [privateListing, setPrivateListing] = useState(Boolean(listing?.privateListing));
  const [privateConsent, setPrivateConsent] = useState(Boolean(listing?.privateConsent));

  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  const numericPrice = Number(price) || 0;
  const numericCarpet = Number(carpetArea) || 0;
  const priceCr = (numericPrice / 10_000_000).toFixed(2);
  const pricePerSqFt = numericCarpet > 0 ? Math.round(numericPrice / numericCarpet).toLocaleString("en-IN") : "—";

  async function uploadFiles(files: FileList | null, target: "images" | "floorPlans" | "videos") {
    if (!files?.length) return;
    setUploading(true);
    setMessage("");
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const data = new FormData();
        data.set("file", file);
        const res = await fetch("/api/v1/media", { method: "POST", body: data });
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || "Upload failed");
        uploaded.push(json.url);
      }
      if (target === "images") setImages((prev) => [...prev, ...uploaded]);
      if (target === "floorPlans") setFloorPlans((prev) => [...prev, ...uploaded]);
      if (target === "videos") setVideos((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function makeCover(index: number) {
    setImages((prev) => {
      const copy = [...prev];
      const [chosen] = copy.splice(index, 1);
      return [chosen, ...copy];
    });
  }

  function movePhoto(index: number, delta: number) {
    setImages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  }

  const submissionGaps: string[] = [];
  if (numericPrice < 50_000_000) submissionGaps.push("Price must be at least ₹5 Crore (50,000,000 INR).");
  if (images.length < 8) submissionGaps.push(`Upload at least 8 photos (${images.length}/8 added).`);
  if (floorPlans.length < 1) submissionGaps.push("Add at least 1 floor plan.");
  if (!reraId.trim() && noReraReason.trim().length < 10)
    submissionGaps.push("Provide RERA ID or an explanation (10+ characters).");
  if (privateListing && !privateConsent) submissionGaps.push("Confirm seller consent for Private Circle listing.");

  async function saveOrSubmit(submitForReview: boolean) {
    setBusy(true);
    setMessage("");
    setErrors([]);
    try {
      const body = {
        title: title.trim(),
        description: description.trim(),
        propertyType,
        city,
        locality: locality.trim(),
        address: address.trim(),
        ...(latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) } : {}),
        bedrooms: Number(bedrooms),
        bathrooms: Number(bathrooms),
        configuration: configuration.trim(),
        carpetArea: Number(carpetArea),
        superArea: Number(superArea || 0),
        furnishing,
        possessionStatus,
        price: Math.round(numericPrice),
        priceOnRequest,
        reraId: reraId.trim(),
        noReraReason: noReraReason.trim(),
        images,
        floorPlans,
        videos,
        amenities: amenitiesText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        privateListing,
        privateConsent,
      };

      const res = await fetch(listing ? `/api/v1/listings/${listing.id}` : "/api/v1/listings", {
        method: listing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.message || "Could not save listing.");
        return;
      }

      if (submitForReview) {
        const subRes = await fetch(`/api/v1/listings/${json.data.id}/submit`, { method: "POST" });
        const subJson = await subRes.json();
        if (!subRes.ok) {
          setMessage(`Draft saved, but not submitted: ${subJson.message}`);
          setErrors(subJson.errors || []);
          router.refresh();
          return;
        }
        setMessage("Listing submitted for admin approval. It will remain hidden until approved.");
      } else {
        setMessage("Listing saved as draft.");
      }

      router.refresh();
      if (onDone) onDone();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dashboard-form" style={{ margin: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <h3 style={{ margin: 0 }}>{listing ? `Edit: ${listing.title}` : "Create a luxury listing (8-step wizard)"}</h3>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          Step {step + 1} of {STEPS.length}
        </span>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 20 }}>
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            className="small-button"
            onClick={() => setStep(idx)}
            style={{
              fontSize: 12,
              padding: "6px 10px",
              background: step === idx ? "var(--navy)" : "#fff",
              color: step === idx ? "#fff" : "var(--ink)",
              borderColor: step === idx ? "var(--navy)" : "#cbd5e1",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {step === 0 && (
        <div>
          <label>
            Property title
            <input value={title} onChange={(e) => setTitle(e.target.value)} minLength={5} placeholder="e.g. The Courtyard House in Sector 42" />
          </label>
          <label>
            Property category
            <select value={propertyType} onChange={(e) => setPropertyType(e.target.value as Listing["propertyType"])}>
              <option value="villa">Villa</option>
              <option value="penthouse">Penthouse</option>
              <option value="apartment">Apartment</option>
              <option value="floor">Builder floor</option>
              <option value="plot">Residential plot</option>
            </select>
          </label>
          <label>
            Architectural description (min 20 chars)
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe orientation, natural light, materials, outdoor space and neighbourhood context..."
            />
          </label>
        </div>
      )}

      {step === 1 && (
        <div className="dashboard-grid">
          <label>
            Launch city
            <select
              value={city}
              onChange={(e) => {
                const c = e.target.value as "Gurugram" | "Delhi" | "Noida";
                setCity(c);
                if (!latitude && !longitude) {
                  setLatitude(String(CITY_COORDS[c].lat));
                  setLongitude(String(CITY_COORDS[c].lng));
                }
              }}
            >
              <option value="Gurugram">Gurugram</option>
              <option value="Delhi">Delhi</option>
              <option value="Noida">Noida</option>
            </select>
          </label>
          <label>
            Locality / Sector
            <input value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="e.g. Sector 42, Golf Course Road, Jor Bagh" />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            Complete address (masked publicly if marked Private Circle)
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Plot / House no, Block, Sector, City" />
          </label>
          <label>
            Map latitude
            <input type="number" step="any" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="28.4595" />
          </label>
          <label>
            Map longitude
            <input type="number" step="any" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="77.0266" />
          </label>
          <div style={{ gridColumn: "1 / -1" }}>
            <button
              type="button"
              className="small-button"
              onClick={() => {
                setLatitude(String(CITY_COORDS[city].lat));
                setLongitude(String(CITY_COORDS[city].lng));
              }}
            >
              Set {city} centre pin
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="dashboard-grid">
          <label>
            Bedrooms
            <input type="number" min={0} max={20} value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} />
          </label>
          <label>
            Bathrooms
            <input type="number" min={0} max={20} value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} />
          </label>
          <label>
            Configuration
            <input value={configuration} onChange={(e) => setConfiguration(e.target.value)} placeholder="4 BHK + Study + Staff" />
          </label>
          <label>
            Carpet area (sq ft)
            <input type="number" min={1} value={carpetArea} onChange={(e) => setCarpetArea(e.target.value)} />
          </label>
          <label>
            Super area (sq ft, optional)
            <input type="number" min={0} value={superArea} onChange={(e) => setSuperArea(e.target.value)} />
          </label>
          <label>
            Furnishing
            <select value={furnishing} onChange={(e) => setFurnishing(e.target.value)}>
              <option>Unfurnished</option>
              <option>Semi-furnished</option>
              <option>Fully furnished</option>
            </select>
          </label>
          <label>
            Possession status
            <select value={possessionStatus} onChange={(e) => setPossessionStatus(e.target.value)}>
              <option>Ready to move</option>
              <option>Under construction</option>
              <option>New launch</option>
            </select>
          </label>
        </div>
      )}

      {step === 3 && (
        <div>
          <label>
            Actual asking price in INR (minimum ₹5,00,00,000 / ₹5 Cr)
            <input
              type="number"
              min={50000000}
              step={500000}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
          <p style={{ fontSize: 13, color: numericPrice < 50000000 ? "#9e302c" : "var(--muted)" }}>
            Equivalent: <strong>₹{priceCr} Cr</strong> · Rate: <strong>₹{pricePerSqFt} / sq ft</strong>
            {numericPrice < 50000000 && " — Below ₹5 Crore minimum floor!"}
          </p>
          <label className="checkbox-label">
            <input type="checkbox" checked={priceOnRequest} onChange={(e) => setPriceOnRequest(e.target.checked)} />
            Price on Request (hides price publicly while still enforcing the ₹5 Cr minimum floor)
          </label>
        </div>
      )}

      {step === 4 && (
        <div>
          <div style={{ padding: 12, borderRadius: 8, background: sellerVerified ? "#ebf5ee" : "#fff7e6", marginBottom: 14, fontSize: 13 }}>
            Seller verification status: <strong>{sellerVerified ? "Verified ✓" : "Pending / Not submitted"}</strong>. Ensure your ID and ownership/RERA authority documents are submitted in the Verification section.
          </div>
          <label>
            RERA registration ID (if applicable)
            <input value={reraId} onChange={(e) => setReraId(e.target.value)} placeholder="e.g. RERA-HR-42-001" />
          </label>
          <label>
            Reason if RERA ID is unavailable (min 10 characters when RERA ID is blank)
            <textarea
              rows={3}
              value={noReraReason}
              onChange={(e) => setNoReraReason(e.target.value)}
              placeholder="e.g. Resale freehold single-plot residence completed prior to RERA commencement."
            />
          </label>
        </div>
      )}

      {step === 5 && (
        <div>
          <label>
            Upload property photographs (JPEG/PNG · minimum 8 required for submission · {images.length}/8 added)
            <input
              type="file"
              accept="image/jpeg,image/png"
              multiple
              disabled={uploading}
              onChange={(e) => uploadFiles(e.target.files, "images")}
            />
          </label>
          {images.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10, marginBottom: 16 }}>
              {images.map((url, idx) => (
                <div key={`${url}-${idx}`} style={{ border: "1px solid var(--line)", padding: 6, borderRadius: 8, background: "#fff" }}>
                  <img src={url} alt={`Photo ${idx + 1}`} style={{ width: "100%", height: 90, objectFit: "cover", borderRadius: 6 }} />
                  <small style={{ display: "block", margin: "4px 0" }}>{idx === 0 ? "★ Cover photo" : `Photo ${idx + 1}`}</small>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {idx > 0 && (
                      <button type="button" className="small-button" style={{ padding: "3px 6px", fontSize: 11 }} onClick={() => makeCover(idx)}>
                        Cover
                      </button>
                    )}
                    <button type="button" className="small-button" style={{ padding: "3px 6px", fontSize: 11 }} onClick={() => movePhoto(idx, -1)}>
                      ←
                    </button>
                    <button type="button" className="small-button" style={{ padding: "3px 6px", fontSize: 11 }} onClick={() => movePhoto(idx, 1)}>
                      →
                    </button>
                    <button
                      type="button"
                      className="small-button"
                      style={{ padding: "3px 6px", fontSize: 11 }}
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <label>
            Upload floor plan (JPEG, PNG or PDF · {floorPlans.length} added)
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              multiple
              disabled={uploading}
              onChange={(e) => uploadFiles(e.target.files, "floorPlans")}
            />
          </label>
          <label>
            Floor plan URLs (space or newline separated)
            <textarea
              rows={2}
              value={floorPlans.join("\n")}
              onChange={(e) => setFloorPlans(e.target.value.split(/\s+/).filter(Boolean))}
              placeholder="/api/v1/media/media-... or https://..."
            />
          </label>

          <label>
            Optional property video (MP4)
            <input
              type="file"
              accept="video/mp4"
              disabled={uploading}
              onChange={(e) => uploadFiles(e.target.files, "videos")}
            />
          </label>
          <label>
            Video URLs (optional)
            <textarea
              rows={2}
              value={videos.join("\n")}
              onChange={(e) => setVideos(e.target.value.split(/\s+/).filter(Boolean))}
            />
          </label>
        </div>
      )}

      {step === 6 && (
        <div>
          <label>
            Amenities (comma separated)
            <textarea
              rows={3}
              value={amenitiesText}
              onChange={(e) => setAmenitiesText(e.target.value)}
              placeholder="Private garden, Lap pool, Private lift, 4-car parking, Staff room"
            />
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={privateListing} onChange={(e) => setPrivateListing(e.target.checked)} />
            Private Circle listing (visible only to approved members; exact street address masked)
          </label>
          {privateListing && (
            <label className="checkbox-label" style={{ marginTop: 8 }}>
              <input type="checkbox" checked={privateConsent} onChange={(e) => setPrivateConsent(e.target.checked)} />
              I explicitly consent to list this property privately off-market for verified Private Circle members.
            </label>
          )}
        </div>
      )}

      {step === 7 && (
        <div>
          <div style={{ padding: 16, border: "1px solid var(--line)", borderRadius: 10, background: "#fff", marginBottom: 16 }}>
            <p className="eyebrow">LISTING PREVIEW</p>
            <h4 style={{ margin: "4px 0 8px", fontSize: 20 }}>{title || "Untitled residence"}</h4>
            <p style={{ margin: "0 0 8px", color: "var(--muted)", fontSize: 13 }}>
              {locality || "Locality"}, {city} · {propertyType} · {configuration || `${bedrooms} BHK`} · {carpetArea} sq ft
            </p>
            <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
              {priceOnRequest ? `Price on request (Internal: ₹${priceCr} Cr)` : `₹${priceCr} Cr`} · ₹{pricePerSqFt}/sq ft
            </p>
            <p style={{ margin: 0, fontSize: 13 }}>{description || "No description yet."}</p>
          </div>

          <div style={{ padding: 14, borderRadius: 10, background: submissionGaps.length ? "#fff7e6" : "#ebf5ee", marginBottom: 16 }}>
            <strong>{submissionGaps.length ? "Submission readiness checklist:" : "Ready for admin review ✓"}</strong>
            {submissionGaps.length > 0 && (
              <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 13 }}>
                {submissionGaps.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            )}
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className="button button-dark"
              disabled={busy || uploading || images.length < 1 || submissionGaps.length > 0}
              onClick={() => saveOrSubmit(true)}
            >
              {busy ? "Submitting..." : "Submit for admin approval"}
            </button>
            <button
              type="button"
              className="small-button"
              disabled={busy || uploading || images.length < 1}
              onClick={() => saveOrSubmit(false)}
            >
              Save as draft
            </button>
          </div>
        </div>
      )}

      {message && (
        <p role="status" style={{ marginTop: 12, fontWeight: 600 }}>
          {message}
        </p>
      )}
      {errors.length > 0 && (
        <ul style={{ color: "#9e302c", fontSize: 13 }}>
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
        <button type="button" className="small-button" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
          ← Back
        </button>
        {step < STEPS.length - 1 && (
          <button type="button" className="small-button" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
            Next step →
          </button>
        )}
      </div>
    </div>
  );
}
