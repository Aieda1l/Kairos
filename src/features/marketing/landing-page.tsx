import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PublicFooter } from "@/components/public-footer";
import { CHROME_WEB_STORE_LISTING_URL, FIREFOX_ADDON_LISTING_URL } from "@/lib/extension-distribution";
import { DashboardPreview } from "./dashboard-preview";
import "./landing.css";

type LandingProps = { guestEnabled: boolean };

function EntryLinks({ guestEnabled, final = false }: LandingProps & { final?: boolean }) {
  return (
    <div className="landing-actions">
      <Link className="landing-button landing-primary" href="/sign-in?returnTo=/upcoming">
        Sign in <ArrowUpRight aria-hidden="true" size={17} />
      </Link>
      {guestEnabled && <Link className="landing-button landing-secondary" href="/guest/upcoming">{final ? "Explore guest mode" : "Try without an account"}</Link>}
    </div>
  );
}

export function LandingPage({ guestEnabled }: LandingProps) {
  return (
    <>
      <a className="landing-skip" href="#landing-main">Skip to content</a>
      <div className="landing-mast">
        <header className="landing-wrap landing-header">
          <Link href="/" className="landing-wordmark" aria-label="Kairos home">
            <Image src="/icon.png" alt="" width={34} height={34} unoptimized /> Kairos
          </Link>
          <nav className="landing-nav" aria-label="About Kairos">
            <a href="#how-it-works">How it works</a><a href="#sources">Sources</a><Link href="/privacy">Privacy</Link>
          </nav>
          <Link className="landing-button landing-open" href="/upcoming">Open Kairos <ArrowUpRight aria-hidden="true" size={17} /></Link>
        </header>
      </div>
      <main id="landing-main" className="landing">
        <section className="landing-hero" aria-labelledby="landing-headline">
          <div className="landing-wrap landing-hero-grid">
            <div className="landing-intro">
              <h1 id="landing-headline">See what’s due. <span>Across your courses.</span></h1>
              <p>Bring assignments from Canvas, Gradescope, and Ed into one dashboard and see what’s due next.</p>
              <EntryLinks guestEnabled={guestEnabled} />
            </div>
            <DashboardPreview />
          </div>
        </section>
        <nav className="landing-mobile-nav landing-wrap" aria-label="Explore Kairos">
          <a href="#how-it-works">How it works</a>
          <a href="#sources">Sources</a>
        </nav>
        <section id="how-it-works" className="landing-wrap landing-section">
          <h2>How Kairos works</h2>
          <ol className="landing-steps">
            <li><h3>Connect the sources you use</h3><p>Canvas, Gradescope, and Ed</p></li>
            <li><h3>Review upcoming coursework</h3><p>Deadlines, status, and published grades where available</p></li>
            <li><h3>Publish copies to your calendar</h3><p>Optional in account mode</p></li>
          </ol>
        </section>
        <section id="sources" className="landing-detail-band">
          <div className="landing-wrap landing-section">
            <h2>Coursework sources and calendars</h2>
            <div className="landing-details">
              <div>
                <h3>Bring coursework into Kairos</h3>
                <p>Your assignment dashboard shows coursework from Canvas, Gradescope, and Ed. Source access depends on your own courses and accounts. The Canvas connector currently supports canvas.uw.edu.</p>
                <p>For Canvas submission status and Gradescope sync, install Kairos Bridge from the <a href={CHROME_WEB_STORE_LISTING_URL} target="_blank" rel="noreferrer">Chrome Web Store</a> for desktop Chrome 120+ or from <a href={FIREFOX_ADDON_LISTING_URL} target="_blank" rel="noreferrer">Mozilla Add-ons</a> for desktop Firefox 140+.</p>
              </div>
              <div>
                <h3>Send deadline copies to your calendar</h3>
                <p>Calendar connections are optional and separate from sign-in. With an account, you can publish deadlines to Google Calendar, Outlook / Microsoft 365, or Apple iCloud Calendar. Calendar edits do not change your coursework at its source.</p>
                <p>For iCloud, create a writable calendar named Kairos before connecting it.</p>
              </div>
            </div>
          </div>
        </section>
        <section className="landing-wrap landing-section">
          <h2>Your account and coursework</h2>
          <div className="landing-details">
            <div>
              <h3>Using Kairos</h3>
              <p>Kairos is UW-first and open to students with Google or Microsoft accounts. You can sign in without a University of Washington identity. Connected coursework is saved to your Kairos account.</p>
              {guestEnabled && <p>In guest mode, your coursework stays in this browser’s storage. Some source requests use transient server processing. See how <Link href="/privacy">guest data is handled</Link>.</p>}
            </div>
            <div>
              <h3>An independent student project</h3>
              <p>Kairos is not affiliated with or endorsed by the University of Washington. The hosted service is under active development and public beta launch remains pending.</p>
              <p>Source availability and provider consent may limit access. <Link href="/support">Contact support</Link> for help.</p>
            </div>
          </div>
        </section>
        <section className="landing-end">
          <div className="landing-wrap">
            <h2>See your upcoming coursework</h2>
            <EntryLinks guestEnabled={guestEnabled} final />
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
