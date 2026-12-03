import Link from "next/link";
import type {ReactNode} from "react";
import {PublicFooter} from "@/components/public-footer";
import {PageHeading} from "@/components/ui/page-heading";
import {Surface} from "@/components/ui/surface";

export function PublicDocument({title,children}:{title:string;children:ReactNode}){
  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Link href="/" aria-label="Kairos home" className="inline-flex min-h-11 items-center gap-3 rounded-xl font-semibold tracking-tight">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-[var(--brand-indigo)] text-sm text-white">K</span>
          Kairos
        </Link>
        <Surface className="mt-6 px-5 py-7 shadow-[var(--shadow-panel)] sm:px-10 sm:py-10">
          <PageHeading title={title}/>
          {children}
        </Surface>
      </main>
      <PublicFooter/>
    </div>
  );
}
