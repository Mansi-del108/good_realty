import type { Metadata } from "next";
import { PageIntro } from "@/components/page-intro";
export const metadata: Metadata = { title: "Cookies", description: "How Good Realty uses cookies and similar technologies.", alternates: { canonical: "/cookies" } };
export default function Cookies() { return <main><PageIntro eyebrow="LEGAL" title="Your choices, respected." description="An explanation of cookies and similar technologies used on this website." /><section className="legal-page"><p className="eyebrow">DRAFT FOR COUNSEL REVIEW</p><h2>Cookie notice</h2><p>This page is a launch placeholder. Before launch, add the approved cookie notice and connect it to a consent manager. Analytics and marketing tags should load only after the visitor gives consent.</p></section></main>; }
