import type { TableHTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";

export function Table(props: TableHTMLAttributes<HTMLTableElement>) {
  return <table className="w-full border-collapse text-sm tabular-nums" {...props} />;
}

export function Th(props: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className="border-b border-[var(--border)] px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]" {...props} />;
}

export function Td(props: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className="border-b border-[var(--border)] px-3 py-3 align-middle text-[var(--foreground)]" {...props} />;
}
