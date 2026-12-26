"use client";
import { useState } from "react";
import { PropertyCard, type Property } from "./property-card";
export function FeaturedCollection({ properties }: { properties: Property[] }) {
 const [view,setView]=useState("grid"); const [sort,setSort]=useState("newest");
 const items=[...properties].sort((a,b)=>sort==="low" ? Number(a.price.replace(/[^0-9.]/g,""))-Number(b.price.replace(/[^0-9.]/g,"")) : sort==="high" ? Number(b.price.replace(/[^0-9.]/g,""))-Number(a.price.replace(/[^0-9.]/g,"")) : 0);
 return <><div className="featured-controls"><button onClick={()=>setView("grid")} aria-pressed={view==="grid"}>Grid view</button><button onClick={()=>setView("map")} aria-pressed={view==="map"}>Map view</button><select aria-label="Sort listings" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="low">Price low to high</option><option value="high">Price high to low</option></select></div>{view==="grid" ? <div className="property-grid">{items.map(p=><PropertyCard key={p.slug} property={p}/>)}</div> : <div className="featured-map">{items.map(p=><p key={p.slug}><a href={"https://www.openstreetmap.org/search?query="+encodeURIComponent(p.location+", "+p.city)} target="_blank" rel="noreferrer">{p.title} · {p.location}, {p.city} ↗</a></p>)}</div>}</>;
}
