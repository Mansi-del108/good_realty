import type { Metadata } from "next";
import { PageIntro } from "@/components/page-intro";
export const metadata: Metadata = { title: "New launches", description: "Newly introduced homes across Delhi NCR, thoughtfully selected by Good Realty.", alternates: { canonical: "/new-launches" } };
export default function NewLaunches() { return <main><PageIntro eyebrow="JUST ARRIVED" title="New to Good Realty." description="Freshly introduced residences, selected with the same care as every home in our collection." /><section className="results-section"><div className="empty-state"><h2>Something good is on its way.</h2><p>Approved new residences will appear here after review by our team.</p><a className="text-link" href="/contact">Get in touch <span>↗</span></a></div></section></main>; }
