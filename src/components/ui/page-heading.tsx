import type {ReactNode} from "react";

export function PageHeading({title,description,actions}:{title:string;description?:ReactNode;actions?:ReactNode}){
  return <header className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0"><h1 className="break-words text-3xl font-semibold tracking-tight">{title}</h1>{description&&<div className="mt-2 text-sm text-[var(--muted)]">{description}</div>}</div>{actions&&<div className="flex flex-wrap gap-2">{actions}</div>}</header>;
}
