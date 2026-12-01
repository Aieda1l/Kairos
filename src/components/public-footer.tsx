import Link from "next/link";

const pages = [
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
  ["Support", "/support"],
  ["Security", "/security"],
] as const;

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--border)] px-4 py-5 text-[var(--muted)]">
      <div className="mx-auto flex max-w-[76.5rem] flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <span className="font-semibold text-[var(--foreground)]">Kairos</span>
        <nav aria-label="Legal and contact" className="flex flex-wrap gap-x-5">
          {pages.map(([label, href]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline">{label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
