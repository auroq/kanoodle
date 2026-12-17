import type { SectionId } from "../model/tracker";

export const SECTION_TITLES: Record<SectionId, string> = {
  flat: "Flat puzzles",
  stacked: "Stacked puzzles",
  "photo-flat": "Booklet photos · flat",
  "photo-stacked": "Booklet photos · pyramid",
};

export function formatSolvedAt(solvedAt: string | null): string {
  if (!solvedAt) return "Not solved yet";
  const date = new Date(solvedAt);
  return Number.isNaN(date.getTime()) ? "Solved" : `Solved ${date.toLocaleDateString(undefined, { dateStyle: "medium" })}`;
}
