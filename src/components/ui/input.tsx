import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/ui";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "min-h-11 w-full rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 text-base text-[var(--foreground)] placeholder:text-[var(--muted)] aria-invalid:border-[var(--danger)] disabled:cursor-not-allowed disabled:bg-[var(--disabled-background)] disabled:text-[var(--disabled-foreground)]",
        className,
      )}
      {...props}
    />
  );
}
