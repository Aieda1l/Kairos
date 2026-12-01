import { cn } from "@/lib/ui";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("rounded-lg bg-[var(--surface-muted)] motion-safe:animate-pulse", className)} />;
}
