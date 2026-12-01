import type { Metadata } from "next";
import { LandingPage } from "@/features/marketing/landing-page";
import { getGuestEnabled } from "@/lib/guest/server/feature";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kairos — coursework and deadline dashboard",
  description: "UW-first assignment dashboard for Canvas, Gradescope, and Ed. Sign in with Google or Microsoft; calendar connections are optional.",
  alternates: { canonical: "https://mykairos.me/" },
};

export default async function HomePage() {
  return <LandingPage guestEnabled={await getGuestEnabled()} />;
}
