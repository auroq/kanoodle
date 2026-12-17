import type { SectionId, TrackedPuzzle } from "@/models/puzzle";

export type {
  BoardStyle,
  PieceDefinition,
  PieceStyle,
  PuzzleImage,
  PuzzleSection,
  PuzzleUpdate,
  SectionId,
  TrackedPuzzle,
  TrackerSnapshot,
} from "@/models/puzzle";

export type StatusFilter = "all" | "unsolved" | "solved";
export type KindFilter = "all" | "flat" | "stacked";
export type ToPlaceMode = "exactly" | "atMost" | "atLeast";
export type PuzzleKind = Exclude<KindFilter, "all">;

export interface Filters {
  status: StatusFilter;
  kind: KindFilter;
  toPlace: number | null;
  toPlaceMode: ToPlaceMode;
}

export interface PuzzleRef {
  section: SectionId;
  name: string;
}

export interface Tally {
  solved: number;
  total: number;
}

export function refOf(puzzle: TrackedPuzzle): PuzzleRef {
  return { section: puzzle.section, name: puzzle.name };
}

export function sameRef(a: PuzzleRef | null, b: PuzzleRef | null): boolean {
  return a !== null && b !== null && a.section === b.section && a.name === b.name;
}
