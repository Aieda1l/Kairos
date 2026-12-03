import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/ui";

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "min-h-11 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 text-base text-[var(--foreground)] aria-invalid:border-[var(--danger)] disabled:cursor-not-allowed disabled:bg-[var(--disabled-background)] disabled:text-[var(--disabled-foreground)]",
        className,
      )}
      {...props}
    />
  );
}
