import Link from "next/link";
import {PublicDocument} from "@/components/public-document";

export default function NotFound(){
  return (
    <PublicDocument title="Page not found">
      <div className="mt-6 space-y-5 text-[var(--muted)]">
        <p>The page you requested does not exist or is not available.</p>
        <Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-[var(--accent)] px-4 py-2.5 font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]">Return home</Link>
      </div>
    </PublicDocument>
  );
}
