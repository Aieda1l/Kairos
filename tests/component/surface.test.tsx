// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Surface } from "@/components/ui/surface";

it("marks a glass surface and preserves its div props", () => {
  render(<Surface variant="glass" role="region" aria-label="Preview" className="p-8">Calendar preview</Surface>);

  const panel = screen.getByRole("region", { name: "Preview" });
  expect(panel).toHaveAttribute("data-surface", "glass");
  expect(panel).toHaveClass("p-8");
  expect(panel).toHaveTextContent("Calendar preview");
});

it("defaults to a solid surface", () => {
  render(<Surface>Settings</Surface>);

  const defaultPanel = screen.getByText("Settings");
  expect(defaultPanel).toHaveAttribute("data-surface", "solid");
});

it("supports a muted surface", () => {
  render(<Surface variant="muted">Empty state</Surface>);

  expect(screen.getByText("Empty state")).toHaveAttribute("data-surface", "muted");
});
