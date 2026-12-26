import Link from "next/link";
export default function NotFound() { return <main className="not-found"><p className="eyebrow">404 · NOT FOUND</p><h1>This address took a different turn.</h1><p>Let’s find the right place together.</p><Link href="/residences" className="button button-dark">Explore residences <span>↗</span></Link></main>; }
