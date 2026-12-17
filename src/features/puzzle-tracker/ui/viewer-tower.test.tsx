import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDom } from "@testing/helpers/dom";
import { fakeTracker } from "@testing/helpers/fake-tracker";
import { puzzleSection, trackedPuzzle } from "@testing/helpers/fixtures";
import type { PieceDefinition, PuzzleSection, TrackedPuzzle } from "@/models/puzzle";
import { Viewer } from "./viewer";

const PIECES: PieceDefinition[] = [
  { key: "a", label: "A", color: "#d97706", shape: null },
  { key: "b", label: "B", color: "#2563eb", shape: null },
  { key: "c", label: "C", color: "#7c3aed", shape: null },
];

const show = (puzzle: TrackedPuzzle, section: PuzzleSection) => {
  const tracker = fakeTracker({ sections: [section], selected: puzzle });
  render(<Viewer puzzle={puzzle} section={section} tracker={tracker} />);
  return tracker;
};

describe("when showing stacked puzzle views", () => {
  useDom();

  it("should show the static layers beside a 3D tower and separate fixed pieces", () => {
    const puzzle = trackedPuzzle({ section: "stacked", name: "tower", layers: [["a"], ["ab", "ba"]] });
    const section = puzzleSection({ id: "stacked", pieces: PIECES, puzzles: [puzzle] });
    show(puzzle, section);

    expect(screen.getByRole("img", { name: "Layers of tower", hidden: true })).toBeTruthy();
    const tower = screen.getByRole("img", { name: "Rotatable 3D tower", hidden: true });
    expect(tower).toBeTruthy();
    expect(tower.classList.contains("is-interactive")).toBe(false);
    expect(within(screen.getByRole("region", { name: "Pieces to place", hidden: true })).getAllByRole("listitem", { hidden: true }).map((item) => item.getAttribute("aria-label"))).toEqual(["Piece C"]);
    expect(within(screen.getByRole("region", { name: "Fixed pieces", hidden: true })).getAllByRole("listitem", { hidden: true }).map((item) => item.getAttribute("aria-label"))).toEqual([
      "Piece A, fixed on the board",
      "Piece B, fixed on the board",
    ]);
    expect(screen.getByRole("status", { hidden: true }).textContent).toContain("Drag the 3D tower to rotate");
  });

  it("should keep tower keyboard rotation from changing the selected puzzle", () => {
    const puzzle = trackedPuzzle({ section: "stacked", name: "tower", layers: [["a"]] });
    const section = puzzleSection({ id: "stacked", pieces: PIECES, puzzles: [puzzle] });
    const tracker = show(puzzle, section);
    const tower = screen.getByRole("img", { name: "Rotatable 3D tower", hidden: true });

    fireEvent.keyDown(tower, { key: "ArrowLeft" });

    expect(tracker.step).not.toHaveBeenCalled();
  });

  it("should not show a tower for flat puzzles", () => {
    const flat = trackedPuzzle({ section: "flat", name: "flat", layers: [["a"]] });
    show(flat, puzzleSection({ id: "flat", pieces: PIECES, puzzles: [flat] }));
    expect(screen.getByRole("img", { name: "Starting position of flat", hidden: true })).toBeTruthy();
    expect(screen.queryByRole("img", { name: "Rotatable 3D tower", hidden: true })).toBeNull();
  });

  it("should not show a tower for stacked photos", () => {
    const photo = trackedPuzzle({
      section: "photo-stacked",
      name: "photo",
      image: { thumb: "/thumb.jpg", full: "/full.jpg", page: "/page.jpg" },
    });
    show(photo, puzzleSection({ id: "photo-stacked", directory: null, pieces: PIECES, puzzles: [photo] }));
    expect(screen.getByRole("img", { name: "Photo of puzzle photo", hidden: true })).toBeTruthy();
    expect(screen.queryByRole("img", { name: "Rotatable 3D tower", hidden: true })).toBeNull();
  });
});