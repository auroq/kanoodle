export const FILE_SECTIONS = ["flat", "stacked"] as const;
export const PHOTO_SECTIONS = ["photo-flat", "photo-stacked"] as const;
export const SECTION_IDS = [...FILE_SECTIONS, ...PHOTO_SECTIONS] as const;

export type FileSectionId = (typeof FILE_SECTIONS)[number];
export type PhotoSectionId = (typeof PHOTO_SECTIONS)[number];
export type SectionId = (typeof SECTION_IDS)[number];
export type CellStyle = "round" | "square";

export interface BoardStyle {
  cell: CellStyle;
  background: string;
  hole: string;
}

export interface BoardDefinition {
  cols: number | null;
  rows: number | null;
  style: BoardStyle;
}

export interface PieceStyle {
  key: string;
  label: string;
  color: string;
}

export interface PieceDefinition extends PieceStyle {
  shape: string[] | null;
}

export interface GridFile {
  fileName: string;
  text: string;
}

export interface PuzzleSource {
  directory: string;
  board: BoardDefinition;
  pieces: PieceDefinition[];
  files: GridFile[];
}

export interface PuzzleDefinition {
  name: string;
  layers: string[][];
  digest: string;
}

export interface PuzzleImage {
  thumb: string;
  full: string;
  page: string;
}

export interface PhotoPuzzle {
  number: number;
  section: PhotoSectionId;
  image: PuzzleImage;
}

export interface PhotoFile {
  bytes: Uint8Array;
  contentType: string;
}

export interface ProgressRecord {
  section: SectionId;
  name: string;
  digest: string;
  solvedAt: string | null;
  note: string;
}

export interface TrackedPuzzle {
  section: SectionId;
  name: string;
  digest: string;
  layers: string[][];
  image: PuzzleImage | null;
  solved: boolean;
  solvedAt: string | null;
  note: string;
}

export interface PuzzleSection {
  id: SectionId;
  directory: string | null;
  problems: string[];
  style: BoardStyle;
  pieces: PieceDefinition[];
  puzzles: TrackedPuzzle[];
}

export interface TrackerSnapshot {
  sections: PuzzleSection[];
}

export interface PuzzleUpdate {
  solved?: boolean;
  note?: string;
}

export const DEFAULT_BOARD_STYLE: BoardStyle = { cell: "round", background: "#1b1b1f", hole: "#f4f2ee" };
export const MAX_NOTE_LENGTH = 2000;

export function isSectionId(value: string): value is SectionId {
  return (SECTION_IDS as readonly string[]).includes(value);
}
