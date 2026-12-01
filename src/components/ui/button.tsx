import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/ui";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
};

const variants = {
  primary: "bg-[var(--accent)] text-[var(--accent-foreground)] enabled:hover:bg-[var(--accent-hover)]",
  secondary: "border border-[var(--control-border)] bg-[var(--surface)] text-[var(--foreground)] enabled:hover:bg-[var(--surface-muted)]",
  ghost: "bg-transparent text-[var(--foreground)] enabled:hover:bg-[var(--surface-muted)]",
  danger: "bg-[var(--danger)] text-[var(--danger-foreground)] enabled:hover:bg-[var(--danger-hover)]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl font-medium transition-colors disabled:cursor-not-allowed disabled:bg-[var(--disabled-background)] disabled:text-[var(--disabled-foreground)]",
        size === "sm" ? "px-3 py-2 text-sm" : "px-4 py-2.5",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
});
