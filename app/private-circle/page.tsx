import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/page-intro";
import { getSessionUser } from "@/lib/auth";
import { PrivateCircleApplication } from "@/components/private-circle-application";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Private Circle",
  description: "A more personal way to discover exceptional and off-market homes in Delhi NCR.",
  alternates: { canonical: "/private-circle" },
};

export default async function PrivateCircle() {
  const user = await getSessionUser();
  return (
    <main>
      <PageIntro
        eyebrow="A MORE PERSONAL SEARCH"
        title="The right home may not be on the market."
        description="Private Circle is a considered service for buyers seeking exceptional homes, including those not publicly listed."
      />
      <section className="private-page">
        <div className="private-page-image"></div>
        <div className="private-page-copy">
          <p className="eyebrow">PRIVATE CIRCLE</p>
          <h2>
            Good things begin
            <br />
            <em>with a conversation.</em>
          </h2>
          <p>
            Tell us what matters: the way you want to live, where you want to be and when the time is right. Our advisors will get
            to know your brief and share relevant opportunities with care.
          </p>
          <div className="benefit-list">
            <div>
              <span>01</span>
              <p>
                <strong>Thoughtful introductions</strong>
                <br />A selection shaped around your brief and verified off-market mandates.
              </p>
            </div>
            <div>
              <span>02</span>
              <p>
                <strong>Off-market access</strong>
                <br />
                Private homes, launch briefs, deal notes, and private architectural previews.
              </p>
            </div>
            <div>
              <span>03</span>
              <p>
                <strong>Dedicated relationship manager</strong>
                <br />
                One senior advisor, from first call to keys.
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
            <Link className="button button-outline" href="/private">
              Preview off-market teaser <span>↗</span>
            </Link>
          </div>
          <PrivateCircleApplication isSignedIn={Boolean(user)} />
        </div>
      </section>
      <section className="closing-cta">
        <p className="eyebrow">A GOOD PLACE TO BEGIN</p>
        <h2>Tell us what home means to you.</h2>
        <Link className="button button-dark" href="/contact">
          Talk to an advisor <span>↗</span>
        </Link>
      </section>
    </main>
  );
}
