import {Skeleton} from "@/components/ui/skeleton";
import {Surface} from "@/components/ui/surface";

export default function Loading(){
  return <Surface role="status" aria-live="polite" className="space-y-4 p-6">
    <p className="font-medium">Loading your workspace…</p>
    <span className="sr-only">Coursework and settings are loading.</span>
    <Skeleton className="h-8 w-48"/>
    <Skeleton className="h-24 w-full"/>
    <Skeleton className="h-24 w-full"/>
  </Surface>;
}
