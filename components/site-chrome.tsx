"use client";
import { BrandLogo } from "@/components/brand-logo";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CookieConsent } from "@/components/cookie-consent";

const cities = ["Gurugram", "Delhi", "Noida"];

export function Header() {
  const [account, setAccount] = useState<{roles:string[]}|null>(null);
  useEffect(() => {
    fetch("/api/v1/auth/me").then(async response => { if (!response.ok) return; const result = await response.json(); setAccount(result.data); }).catch(() => setAccount(null));
  }, []);
  return <>
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Good Realty home"><BrandLogo /></Link>
      <nav className="main-nav" aria-label="Main navigation">
        <Link href="/residences">Residences</Link><Link href="/locations">Locations</Link><Link href="/new-launches">New launches</Link><Link href="/private-circle">Private Circle</Link>
      </nav>
      <div className="header-actions">{account?.roles.includes("lister") && <Link className="quiet-link" href="/seller#listings">List your property</Link>}{account?.roles.includes("buyer") && <Link className="quiet-link" href="/buyer#saved">Saved properties</Link>}{!account && <Link className="quiet-link" href="/signup?role=lister">List your property</Link>}{account ? <><Link className="sign-in" href={account.roles.includes("admin") ? "/admin" : account.roles.includes("lister") ? "/seller" : "/buyer"}>My dashboard</Link><button className="register-link header-logout" onClick={async () => { await fetch("/api/v1/auth/logout", { method: "POST" }); window.location.assign("/"); }}>Sign out</button></> : <><Link className="sign-in" href="/login">Sign in</Link><Link className="register-link" href="/signup">Register</Link></>}<button className="menu-button" aria-label="Open navigation" onClick={() => document.body.classList.toggle("menu-open")}><span></span><span></span></button></div>
    </header>
    <nav className="city-nav" aria-label="Launch cities">{cities.map(city => <Link key={city} href={`/residences/${city.toLowerCase()}`}>{city}</Link>)}</nav>
    <nav className="mobile-nav"><Link href="/residences">Residences</Link><Link href="/locations">Locations</Link><Link href="/new-launches">New launches</Link><Link href="/private-circle">Private Circle</Link>{!account && <Link href="/signup?role=lister">List your property</Link>}{account?.roles.includes("lister") && <Link href="/seller#listings">List your property</Link>}{account?.roles.includes("buyer") && <Link href="/buyer#saved">Saved properties</Link>}{account ? <><Link href={account.roles.includes("admin") ? "/admin" : account.roles.includes("lister") ? "/seller" : "/buyer"}>My dashboard</Link><button className="mobile-logout" onClick={async () => { await fetch("/api/v1/auth/logout", { method: "POST" }); window.location.assign("/"); }}>Sign out</button></> : <><Link href="/login">Sign in</Link><Link href="/signup">Register</Link></>}</nav>
  </>;
}

export function Footer() {
  return <><footer className="site-footer"><div className="footer-top"><div><Link className="brand footer-brand" href="/"><BrandLogo light /></Link><p>Exceptional homes, thoughtfully found.</p></div><div className="footer-col"><span className="footer-label">Explore</span><Link href="/residences">Residences</Link><Link href="/locations">Locations</Link><Link href="/private-circle">Private Circle</Link></div><div className="footer-col"><span className="footer-label">Good Realty</span><Link href="/list-your-property">List your property</Link><Link href="/about">About</Link><Link href="/contact">Contact</Link></div><div className="footer-col"><span className="footer-label">Get in touch</span><a href="mailto:hello@goodrealty.in">hello@goodrealty.in</a></div></div><div className="footer-bottom"><span>© 2026 Good Realty</span><div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/listing-terms">Listing terms</Link><Link href="/membership-terms">Membership terms</Link><Link href="/cookies">Cookies</Link></div><span>Delhi NCR · India</span></div></footer><CookieConsent /></>;
}
