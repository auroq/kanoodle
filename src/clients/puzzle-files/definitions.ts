import { parse, TomlError } from "smol-toml";
import {
  type BoardDefinition,
  type CellStyle,
  DEFAULT_BOARD_STYLE,
  type PieceDefinition,
} from "@/models/puzzle";
import { PuzzleFilesError } from "./puzzle-files-error";

export interface Definitions {
  board: BoardDefinition;
  pieces: PieceDefinition[];
}

const CELL_STYLES: CellStyle[] = ["round", "square"];
const FILE = "pieces.toml";

function isTable(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(table: Record<string, unknown>, key: string, where: string, fallback: string): string {
  const value = table[key];
  if (value === undefined) return fallback;
  if (typeof value !== "string") throw new PuzzleFilesError(`${FILE}: ${where} ${key} must be text`);
  return value;
}

function size(table: Record<string, unknown>, key: string): number | null {
  const value = table[key];
  if (value === undefined) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 100) {
    throw new PuzzleFilesError(`${FILE}: [board] ${key} must be a whole number from 1 to 100`);
  }
  return value;
}

export function emptyDefinitions(): Definitions {
  return { board: { cols: null, rows: null, style: DEFAULT_BOARD_STYLE }, pieces: [] };
}

export function parseDefinitions(source: string): Definitions {
  let document: Record<string, unknown>;
  try {
    document = parse(source);
  } catch (error) {
    if (error instanceof TomlError) throw new PuzzleFilesError(`${FILE}: line ${error.line}: ${error.message.split("\n")[0]}`);
    throw error;
  }

  const boardTable = document.board ?? {};
  if (!isTable(boardTable)) throw new PuzzleFilesError(`${FILE}: [board] must be a table`);
  const cell = text(boardTable, "cell", "[board]", DEFAULT_BOARD_STYLE.cell);
  if (!CELL_STYLES.includes(cell as CellStyle)) {
    throw new PuzzleFilesError(`${FILE}: [board] cell must be "round" or "square"`);
  }

  const piecesTable = document.pieces ?? {};
  if (!isTable(piecesTable)) throw new PuzzleFilesError(`${FILE}: [pieces] must be a table of pieces`);
  const pieces = Object.entries(piecesTable).map(([key, value]): PieceDefinition => {
    const where = `[pieces.${key}]`;
    if ([...key].length !== 1) throw new PuzzleFilesError(`${FILE}: ${where} piece keys must be a single character`);
    if (key === "." || key === "#" || key === "-") throw new PuzzleFilesError(`${FILE}: ${where} "${key}" cannot be a piece key`);
    if (!isTable(value)) throw new PuzzleFilesError(`${FILE}: ${where} must be a table`);
    const shape = value.shape;
    if (shape !== undefined && !(Array.isArray(shape) && shape.every((line) => typeof line === "string"))) {
      throw new PuzzleFilesError(`${FILE}: ${where} shape must be a list of text rows`);
    }
    return {
      key,
      label: text(value, "label", where, key),
      color: text(value, "color", where, "#888888"),
      shape: (shape as string[] | undefined) ?? null,
    };
  });

  return {
    board: {
      cols: size(boardTable, "cols"),
      rows: size(boardTable, "rows"),
      style: {
        cell: cell as CellStyle,
        background: text(boardTable, "background", "[board]", DEFAULT_BOARD_STYLE.background),
        hole: text(boardTable, "hole", "[board]", DEFAULT_BOARD_STYLE.hole),
      },
    },
    pieces,
  };
}
