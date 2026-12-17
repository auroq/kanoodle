import {
  DEFAULT_BOARD_STYLE,
  type PieceDefinition,
  type PuzzleSection,
  type PuzzleSource,
  type TrackedPuzzle,
} from "@/models/puzzle";

export const CORNER: PieceDefinition = { key: "l", label: "L", color: "#ff8800", shape: ["#.", "##"] };
export const DOMINO: PieceDefinition = { key: "d", label: "d", color: "#000000", shape: ["##"] };
export const SPARE: PieceDefinition = { key: "s", label: "S", color: "#2fa866", shape: null };

export function flatSource(files: Record<string, string>, overrides: Partial<PuzzleSource> = {}): PuzzleSource {
  return {
    directory: "/puzzles/flat",
    board: { cols: 4, rows: 3, style: DEFAULT_BOARD_STYLE },
    pieces: [CORNER, DOMINO],
    files: Object.entries(files).map(([fileName, text]) => ({ fileName, text })),
    ...overrides,
  };
}

export function stackedSource(files: Record<string, string>, overrides: Partial<PuzzleSource> = {}): PuzzleSource {
  return {
    directory: "/puzzles/stacked",
    board: { cols: null, rows: null, style: DEFAULT_BOARD_STYLE },
    pieces: [
      { key: "a", label: "A", color: "#ff0000", shape: null },
      { key: "b", label: "B", color: "#0000ff", shape: null },
    ],
    files: Object.entries(files).map(([fileName, text]) => ({ fileName, text })),
    ...overrides,
  };
}

export function trackedPuzzle(overrides: Partial<TrackedPuzzle> = {}): TrackedPuzzle {
  return {
    section: "flat",
    name: "first",
    digest: "digest-first",
    layers: [["l.dd", "ll..", "...."]],
    image: null,
    solved: false,
    solvedAt: null,
    note: "",
    ...overrides,
  };
}

export function puzzleSection(overrides: Partial<PuzzleSection> = {}): PuzzleSection {
  return {
    id: "flat",
    directory: "/puzzles/flat",
    problems: [],
    style: DEFAULT_BOARD_STYLE,
    pieces: [CORNER, DOMINO, SPARE],
    puzzles: [trackedPuzzle()],
    ...overrides,
  };
}
