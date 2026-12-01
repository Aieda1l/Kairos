import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/ui";

type SurfaceProps = ComponentPropsWithoutRef<"div"> & {
  variant?: "solid" | "muted" | "glass";
};

export function Surface({ variant = "solid", className, ...props }: SurfaceProps) {
  return <div {...props} data-surface={variant} className={cn("surface-panel", className)} />;
}
