import type { HTMLAttributes } from "react";
import { cn } from "@/lib/ui";

export function Alert({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="status"
      className={cn("rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm text-[var(--foreground)]", className)}
      {...props}
    />
  );
}
