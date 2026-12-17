import type {
  Filters,
  KindFilter,
  PieceDefinition,
  PuzzleKind,
  PuzzleRef,
  PuzzleSection,
  SectionId,
  Tally,
  ToPlaceMode,
  TrackedPuzzle,
  TrackerSnapshot,
} from "../model/tracker";

const KINDS: Record<SectionId, PuzzleKind> = {
  flat: "flat",
  stacked: "stacked",
  "photo-flat": "flat",
  "photo-stacked": "stacked",
};

export function kindOf(section: SectionId): PuzzleKind {
  return KINDS[section];
}

export function isPhotoSection(section: SectionId): boolean {
  return section.startsWith("photo-");
}

export function allPuzzles(snapshot: TrackerSnapshot): TrackedPuzzle[] {
  return snapshot.sections.flatMap((section) => section.puzzles);
}

export function tally(puzzles: TrackedPuzzle[]): Tally {
  return { solved: puzzles.filter((puzzle) => puzzle.solved).length, total: puzzles.length };
}

function matchesKind(section: SectionId, kind: KindFilter): boolean {
  return kind === "all" || kindOf(section) === kind;
}

export function remainingPieces(puzzle: TrackedPuzzle, pieces: PieceDefinition[]): PieceDefinition[] {
  const placed = new Set(puzzle.layers.flat().join(""));
  return pieces.filter((piece) => !placed.has(piece.key));
}

type ToPlaceFilter = Pick<Filters, "toPlace" | "toPlaceMode">;

const TO_PLACE_TESTS: Record<ToPlaceMode, (count: number, wanted: number) => boolean> = {
  exactly: (count, wanted) => count === wanted,
  atMost: (count, wanted) => count <= wanted,
  atLeast: (count, wanted) => count >= wanted,
};

function matchesToPlace(section: PuzzleSection, puzzle: TrackedPuzzle, { toPlace, toPlaceMode }: ToPlaceFilter): boolean {
  if (toPlace === null) return true;
  return puzzle.image === null && TO_PLACE_TESTS[toPlaceMode](remainingPieces(puzzle, section.pieces).length, toPlace);
}

export function toPlaceOptions(snapshot: TrackerSnapshot): number[] {
  const counts = snapshot.sections.flatMap((section) =>
    section.puzzles.filter((puzzle) => puzzle.image === null).map((puzzle) => remainingPieces(puzzle, section.pieces).length),
  );
  return [...new Set(counts)].sort((a, b) => a - b);
}

export function visibleSections(snapshot: TrackerSnapshot, filters: Filters): PuzzleSection[] {
  return snapshot.sections
    .filter((section) => matchesKind(section.id, filters.kind))
    .map((section) => ({
      ...section,
      puzzles: section.puzzles.filter(
        (puzzle) =>
          (filters.status === "all" || (filters.status === "solved") === puzzle.solved) &&
          matchesToPlace(section, puzzle, filters),
      ),
    }))
    .filter((section) => !isPhotoSection(section.id) || section.puzzles.length > 0);
}

export function findPuzzle(snapshot: TrackerSnapshot, ref: PuzzleRef | null): TrackedPuzzle | null {
  if (!ref) return null;
  return allPuzzles(snapshot).find((puzzle) => puzzle.section === ref.section && puzzle.name === ref.name) ?? null;
}

function indexOf(puzzles: TrackedPuzzle[], ref: PuzzleRef | null): number {
  return ref ? puzzles.findIndex((puzzle) => puzzle.section === ref.section && puzzle.name === ref.name) : -1;
}

export function neighbour(snapshot: TrackerSnapshot, ref: PuzzleRef, delta: number): TrackedPuzzle | null {
  const puzzles = allPuzzles(snapshot);
  const index = indexOf(puzzles, ref);
  return index < 0 ? null : (puzzles[index + delta] ?? null);
}

export function nextUnsolved(
  snapshot: TrackerSnapshot,
  from: PuzzleRef | null,
  filters: Pick<Filters, "kind" | "toPlace" | "toPlaceMode">,
): TrackedPuzzle | null {
  const puzzles = allPuzzles(snapshot);
  const start = indexOf(puzzles, from);
  const sections = new Map(snapshot.sections.map((section) => [section.id, section]));
  const open = (puzzle: TrackedPuzzle) =>
    !puzzle.solved &&
    matchesKind(puzzle.section, filters.kind) &&
    matchesToPlace(sections.get(puzzle.section) as PuzzleSection, puzzle, filters);
  return puzzles.slice(start + 1).find(open) ?? puzzles.slice(0, Math.max(start, 0)).find(open) ?? null;
}

export function previousUnsolved(
  snapshot: TrackerSnapshot,
  from: PuzzleRef | null,
  filters: Pick<Filters, "kind" | "toPlace" | "toPlaceMode">,
): TrackedPuzzle | null {
  const puzzles = allPuzzles(snapshot);
  const start = indexOf(puzzles, from);
  const sections = new Map(snapshot.sections.map((section) => [section.id, section]));
  const open = (puzzle: TrackedPuzzle) =>
    !puzzle.solved &&
    matchesKind(puzzle.section, filters.kind) &&
    matchesToPlace(sections.get(puzzle.section) as PuzzleSection, puzzle, filters);
  return puzzles.slice(0, Math.max(start, 0)).reverse().find(open) ?? puzzles.slice(start + 1).reverse().find(open) ?? null;
}

export function replacePuzzle(snapshot: TrackerSnapshot, updated: TrackedPuzzle): TrackerSnapshot {
  return {
    sections: snapshot.sections.map((section) =>
      section.id !== updated.section
        ? section
        : { ...section, puzzles: section.puzzles.map((puzzle) => (puzzle.name === updated.name ? updated : puzzle)) },
    ),
  };
}
