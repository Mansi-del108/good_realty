import type { Metadata } from "next";
import "./globals.css";
import "./extended.css";
import "./ui.css";
import "./collections.css";
import "./auth.css";
import "./header.css";
import "./design-system.css";
import { Footer, Header } from "@/components/site-chrome";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.goodrealty.in"),
  title: { default: "Good Realty | Homes of quiet distinction", template: "%s | Good Realty" },
  description: "A considered collection of exceptional homes across Delhi NCR. Discover selected residences from ₹5 Cr.",
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Good Realty", title: "Homes of quiet distinction", description: "A considered collection of exceptional homes across Delhi NCR.", url: "https://www.goodrealty.in", images: ["https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=85"] },
  twitter: { card: "summary_large_image", title: "Good Realty | Homes of quiet distinction", description: "A considered collection of exceptional homes across Delhi NCR." },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const organization = { "@context": "https://schema.org", "@type": "RealEstateAgent", name: "Good Realty", logo: "https://www.goodrealty.in/brand/goodrealty-dark.png", url: "https://www.goodrealty.in", areaServed: ["Delhi", "Gurugram", "Noida"] };
  return <html lang="en"><body><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }} /><Header />{children}<Footer /></body></html>;
}
