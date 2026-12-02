import type {Metadata} from "next";
import {CanvasSourceCard} from "@/features/sources/canvas-source-card";
import {GradescopeSourceCard} from "@/features/sources/gradescope-source-card";
import {EdSourceCard} from "@/features/sources/ed-source-card";
import {CalendarDestinations} from "@/features/sources/calendar-destinations";
import {D1SourceConnectionRepository} from "@/lib/db/d1/repositories/source-connections";
import {getSourceRuntimeContext} from "@/lib/platform/source-runtime";

export const metadata:Metadata={title:"Sources — Kairos Account"};

export default async function SourcesPage(){
  const {db,scope}=await getSourceRuntimeContext();
  const canvas=await new D1SourceConnectionRepository(db,scope).getByKind("canvas");

  return <div>
    <header className="mb-6">
      <p className="text-sm text-[var(--muted)]">Connections</p>
      <h1 className="text-2xl font-semibold tracking-tight">Sources</h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
        Bring deadlines into one dashboard. Sensitive source credentials are encrypted before hosted storage.
      </p>
    </header>
    <nav aria-label="Sources sections" className="mb-6 flex flex-wrap gap-3 text-sm font-medium">
      <a className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2" href="#coursework-sources">Coursework sources</a>
      <a className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2" href="#calendar-destinations">Calendar destinations</a>
    </nav>
    <section id="coursework-sources" aria-labelledby="coursework-heading" className="mb-8">
      <h2 id="coursework-heading" className="text-xl font-semibold">Coursework sources</h2>
      <p className="mb-4 mt-1 text-sm text-[var(--muted)]">Bring coursework into Kairos from your providers.</p>
    <div className="grid gap-4">
      <CanvasSourceCard connection={canvas}/>
      <GradescopeSourceCard/>
      <EdSourceCard/>
    </div>
    </section>
    <CalendarDestinations/>
  </div>;
}
