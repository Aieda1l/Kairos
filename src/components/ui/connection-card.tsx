import {useId, type ReactNode} from "react";

/** A solid, named surface for a source or destination and its controls. */
export function ConnectionCard({title,description,status,children,headingLevel=2}:{title:string;description:ReactNode;status?:ReactNode;children:ReactNode;headingLevel?:2|3}) {
  const id=useId();
  const Heading=headingLevel===3?"h3":"h2";
  return <section aria-labelledby={id} className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0"><Heading id={id} className="text-lg font-semibold">{title}</Heading><div className="mt-1 max-w-2xl text-sm text-[var(--muted)]">{description}</div></div>
      {status}
    </div>
    <div className="mt-5">{children}</div>
  </section>;
}
