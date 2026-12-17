import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { CELL, MARGIN } from "./board-geometry";
import { fakeTracker } from "@testing/helpers/fake-tracker";
import { puzzleSection, trackedPuzzle } from "@testing/helpers/fixtures";
import { useDom } from "@testing/helpers/dom";
import type { PieceDefinition } from "@/models/puzzle";
import { Viewer } from "./viewer";

const PIECES: PieceDefinition[] = [
  { key: "a", label: "A", color: "#d97706", shape: ["##"] },
  { key: "b", label: "B", color: "#2563eb", shape: ["#.", "##"] },
  { key: "c", label: "C", color: "#7c3aed", shape: ["###"] },
];

const section = puzzleSection({ pieces: PIECES });
const puzzle = trackedPuzzle({ name: "draw", digest: "draw-v1", layers: [["aa.....", ".......", ".......", "......."]] });

describe("when drawing pieces in the puzzle viewer", () => {
  useDom();
  let board: SVGSVGElement;
  let tracker: ReturnType<typeof fakeTracker>;
  let rerenderView: ReturnType<typeof render>["rerender"] | undefined;
  let changePuzzle: (selected: typeof puzzle) => void = () => undefined;

  const renderPuzzle = (selected: typeof puzzle) => {
    const view = <Viewer key={`${selected.section}/${selected.name}/${selected.digest}`} puzzle={selected} section={section} tracker={tracker} />;
    if (rerenderView) rerenderView(view);
    else rerenderView = render(view).rerender;
    board = screen.getByRole("img", { name: `Starting position of ${selected.name}`, hidden: true }) as unknown as SVGSVGElement;
    Object.defineProperty(board, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ left: 0, top: 0, width: 7 * CELL + 2 * MARGIN, height: 4 * CELL + 2 * MARGIN, right: 7 * CELL + 2 * MARGIN, bottom: 4 * CELL + 2 * MARGIN, x: 0, y: 0, toJSON: () => ({}) }),
    });
    changePuzzle = renderPuzzle;
  };

  const show = (selected = puzzle, saveError: string | null = null) => {
    tracker = fakeTracker({ sections: [section], selected, saveError });
    renderPuzzle(selected);
  };

  const point = (col: number, row: number) => ({ clientX: MARGIN + (col + 0.5) * CELL, clientY: MARGIN + (row + 0.5) * CELL });

  const draw = (cells: [number, number][], pointerId = 1) => {
    fireEvent.pointerDown(board, { ...point(...cells[0]), pointerId });
    for (const [col, row] of cells.slice(1)) fireEvent.pointerMove(board, { ...point(col, row), pointerId });
    const [col, row] = cells[cells.length - 1];
    fireEvent.pointerUp(board, { ...point(col, row), pointerId });
  };

  beforeEach(() => {
    rerenderView = undefined;
    show();
  });

  it("should accept a rotated known shape and gray out that piece", () => {
    draw([[3, 0], [4, 0], [3, 1]]);

    expect(board.querySelectorAll("[data-placement]")).toHaveLength(1);
    expect(within(screen.getByRole("region", { name: "Pieces to place", hidden: true })).getByRole("listitem", { name: "Piece B, already on the board", hidden: true }).getAttribute("data-placed")).toBe("true");
    expect(screen.getByRole("status", { hidden: true }).textContent).toContain("Placed B temporarily");
    expect(tracker.setSolved).not.toHaveBeenCalled();
  });

  it("should show Solved and mark the puzzle solved after the last piece is placed", () => {
    draw([[3, 0], [4, 0], [3, 1]]);
    expect(screen.queryByRole("dialog", { name: "Solved!", hidden: true })).toBeNull();

    draw([[0, 2], [1, 2], [2, 2]]);

    expect(screen.getByRole("dialog", { name: "Solved!", hidden: true })).toBeTruthy();
    expect(tracker.setSolved).toHaveBeenCalledExactlyOnceWith({ section: "flat", name: "draw" }, true);
  });

  it("should continue to the next puzzle after solving", () => {
    tracker.hasNext = true;
    draw([[3, 0], [4, 0], [3, 1]]);
    draw([[0, 2], [1, 2], [2, 2]]);

    fireEvent.click(screen.getByRole("button", { name: "Continue", hidden: true }));

    expect(tracker.step).toHaveBeenCalledTimes(1);
    expect(tracker.step).toHaveBeenCalledWith(1);
    expect(screen.queryByRole("dialog", { name: "Solved!", hidden: true })).toBeNull();
  });

  it("should show the completion dialog without saving again for a puzzle that is already solved", () => {
    const solvedPuzzle = trackedPuzzle({ name: "draw", digest: "draw-v1", solved: true, layers: puzzle.layers });
    show(solvedPuzzle);
    draw([[3, 0], [4, 0], [3, 1]]);
    draw([[0, 2], [1, 2], [2, 2]]);

    expect(screen.getByRole("dialog", { name: "Solved!", hidden: true })).toBeTruthy();
    expect(tracker.setSolved).not.toHaveBeenCalled();
  });

  it("should allow dismissing and showing the completion dialog again without saving twice", () => {
    draw([[3, 0], [4, 0], [3, 1]]);
    draw([[0, 2], [1, 2], [2, 2]]);
    fireEvent.click(screen.getByRole("button", { name: "Continue", hidden: true }));

    expect(screen.queryByRole("dialog", { name: "Solved!", hidden: true })).toBeNull();
    expect(tracker.step).not.toHaveBeenCalled();

    fireEvent.pointerDown(board, { ...point(0, 2), pointerId: 7 });
    fireEvent.pointerUp(board, { ...point(0, 2), pointerId: 7 });
    draw([[0, 2], [1, 2], [2, 2]]);

    expect(screen.getByRole("dialog", { name: "Solved!", hidden: true })).toBeTruthy();
    expect(tracker.setSolved).toHaveBeenCalledExactlyOnceWith({ section: "flat", name: "draw" }, true);
  });

  it("should keep completion dialog keyboard actions from navigating or toggling solved", () => {
    draw([[3, 0], [4, 0], [3, 1]]);
    draw([[0, 2], [1, 2], [2, 2]]);
    const completion = screen.getByRole("dialog", { name: "Solved!", hidden: true });

    fireEvent.keyDown(completion, { key: "ArrowRight" });
    fireEvent.keyDown(completion, { key: "s" });
    fireEvent.keyDown(completion, { key: "n" });

    expect(tracker.step).not.toHaveBeenCalled();
    expect(tracker.setSolved).toHaveBeenCalledExactlyOnceWith({ section: "flat", name: "draw" }, true);
    expect(tracker.goToNextUnsolved).not.toHaveBeenCalled();
  });

  it("should show save errors and allow retrying from the completion dialog", () => {
    show(puzzle, "database unavailable");
    draw([[3, 0], [4, 0], [3, 1]]);
    draw([[0, 2], [1, 2], [2, 2]]);

    const completion = screen.getByRole("dialog", { name: "Solved!", hidden: true });
    expect(within(completion).getByRole("alert", { hidden: true }).textContent).toContain("database unavailable");
    fireEvent.click(within(completion).getByRole("button", { name: "Retry saving", hidden: true }));

    expect(tracker.setSolved).toHaveBeenCalledTimes(2);
    expect(tracker.setSolved).toHaveBeenLastCalledWith({ section: "flat", name: "draw" }, true);
  });

  it("should map pointer coordinates when the SVG is scaled", () => {
    Object.defineProperty(board, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ left: 0, top: 0, width: (7 * CELL + 2 * MARGIN) / 2, height: (4 * CELL + 2 * MARGIN) / 2, right: (7 * CELL + 2 * MARGIN) / 2, bottom: (4 * CELL + 2 * MARGIN) / 2, x: 0, y: 0, toJSON: () => ({}) }),
    });
    const scaledPoint = (col: number, row: number) => ({ clientX: (MARGIN + (col + 0.5) * CELL) / 2, clientY: (MARGIN + (row + 0.5) * CELL) / 2 });
    fireEvent.pointerDown(board, { ...scaledPoint(3, 0), pointerId: 5 });
    fireEvent.pointerMove(board, { ...scaledPoint(4, 0), pointerId: 5 });
    fireEvent.pointerMove(board, { ...scaledPoint(3, 1), pointerId: 5 });
    fireEvent.pointerUp(board, { ...scaledPoint(3, 1), pointerId: 5 });

    expect(board.querySelectorAll("[data-placement]")).toHaveLength(1);
  });

  it("should report and erase a shape belonging to a piece already on the board", () => {
    draw([[3, 2], [4, 2]]);

    expect(board.querySelectorAll("[data-placement]")).toHaveLength(0);
    expect(screen.getByRole("status", { hidden: true }).textContent).toContain("A is already on the board.");
  });

  it("should report and erase a shape that is not defined", () => {
    draw([[2, 2], [3, 2], [4, 2], [5, 2]]);

    expect(board.querySelectorAll("[data-placement]")).toHaveLength(0);
    expect(screen.getByRole("status", { hidden: true }).textContent).toContain("That shape does not match a defined piece.");
    expect(tracker.setSolved).not.toHaveBeenCalled();
  });

  it("should remove a temporary piece when it is clicked", () => {
    draw([[3, 0], [4, 0], [3, 1]]);
    fireEvent.pointerDown(board, { ...point(3, 0), pointerId: 2 });
    fireEvent.pointerUp(board, { ...point(3, 0), pointerId: 2 });

    expect(board.querySelectorAll("[data-placement]")).toHaveLength(0);
    expect(within(screen.getByRole("region", { name: "Pieces to place", hidden: true })).getByRole("listitem", { name: "Piece B", hidden: true }).getAttribute("data-placed")).toBe("false");
    expect(screen.getByRole("status", { hidden: true }).textContent).toContain("Removed B.");
  });

  it("should not start a drawing on a fixed piece cell", () => {
    fireEvent.pointerDown(board, { ...point(0, 0), pointerId: 3 });
    fireEvent.pointerMove(board, { ...point(3, 0), pointerId: 3 });
    fireEvent.pointerUp(board, { ...point(3, 0), pointerId: 3 });

    expect(board.querySelectorAll("[data-placement]")).toHaveLength(0);
    expect(screen.getByRole("status", { hidden: true }).textContent).toContain("Drag across empty cells to draw a piece");
  });

  it("should discard an unfinished gesture when the pointer is cancelled", () => {
    fireEvent.pointerDown(board, { ...point(3, 0), pointerId: 4 });
    fireEvent.pointerMove(board, { ...point(4, 0), pointerId: 4 });
    fireEvent.pointerCancel(board, { ...point(4, 0), pointerId: 4 });

    expect(board.querySelectorAll("[data-placement]")).toHaveLength(0);
    expect(board.querySelectorAll('[fill-opacity="0.38"]')).toHaveLength(0);
    expect(screen.getByRole("status", { hidden: true }).textContent).toContain("Drag across empty cells to draw a piece");
  });

  it("should keep temporary pieces isolated when the selected puzzle changes", () => {
    draw([[3, 0], [4, 0], [3, 1]]);
    const nextPuzzle = trackedPuzzle({ name: "next", digest: "next-v1", layers: [[".......", ".......", ".......", "......."]] });
    changePuzzle(nextPuzzle);

    const nextBoard = screen.getByRole("img", { name: "Starting position of next", hidden: true });
    expect(nextBoard.querySelectorAll("[data-placement]")).toHaveLength(0);
    expect(within(screen.getByRole("region", { name: "Pieces to place", hidden: true })).getByRole("listitem", { name: "Piece B", hidden: true }).getAttribute("data-placed")).toBe("false");
  });
});