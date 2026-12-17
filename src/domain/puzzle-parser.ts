import type { PieceDefinition, PuzzleDefinition, PuzzleSource } from "@/models/puzzle";
import { digestLayers } from "./digest";
import { splitGrids, splitLayers } from "./grid-text";
import { type Cell, cellsFromShape, EMPTY, formsPiece, shapeProblem } from "./pieces";

export interface ParsedPuzzles {
  puzzles: PuzzleDefinition[];
  problems: string[];
}

type LayerCheck = (layers: string[][], pieces: Map<string, PieceDefinition>) => string | null;

function stem(fileName: string): string {
  return fileName.replace(/\.txt$/i, "");
}

function unknownPiece(layers: string[][], pieces: Map<string, PieceDefinition>): string | null {
  const used = new Set(layers.flat().join(""));
  used.delete(EMPTY);
  const unknown = [...used].find((char) => !pieces.has(char));
  return unknown ? `uses "${unknown}", which is not a piece in pieces.toml` : null;
}

function parse(source: PuzzleSource, sourceProblems: string[], check: LayerCheck): ParsedPuzzles {
  const pieces = new Map(source.pieces.map((piece) => [piece.key, piece]));
  const puzzles: PuzzleDefinition[] = [];
  const problems = [...sourceProblems];
  const seen = new Set<string>();

  for (const file of source.files) {
    const grids = splitGrids(file.text, stem(file.fileName));
    if (!grids.length) problems.push(`${file.fileName}: no grid found`);
    for (const grid of grids) {
      const layers = splitLayers(grid.rows);
      const problem = seen.has(grid.name)
        ? "the name is already used by another puzzle"
        : (unknownPiece(layers, pieces) ?? check(layers, pieces));
      if (problem) problems.push(`${file.fileName}: puzzle "${grid.name}" ${problem}`);
      else {
        seen.add(grid.name);
        puzzles.push({ name: grid.name, layers, digest: digestLayers(layers) });
      }
    }
  }
  return { puzzles, problems };
}

export function parseFlatPuzzles(source: PuzzleSource): ParsedPuzzles {
  const { cols, rows } = source.board;
  if (!source.pieces.length && !source.files.length) return { puzzles: [], problems: [] };
  if (cols === null || rows === null) {
    return { puzzles: [], problems: ["pieces.toml: [board] needs cols and rows for flat puzzles"] };
  }

  const pieceProblems = source.pieces.flatMap((piece) => {
    const problem = piece.shape ? shapeProblem(piece.shape) : null;
    return problem ? [`pieces.toml: piece "${piece.key}" ${problem}`] : [];
  });

  return parse(source, pieceProblems, (layers, pieces) => {
    if (layers.length !== 1) return "has layers, which only stacked puzzles can have";
    const grid = layers[0];
    if (grid.length !== rows || grid.some((line) => line.length !== cols)) {
      return `must be ${rows} rows of ${cols} characters`;
    }
    const cells = new Map<string, Cell[]>();
    grid.forEach((line, row) =>
      [...line].forEach((char, col) => {
        if (char !== EMPTY) cells.set(char, [...(cells.get(char) ?? []), [col, row]]);
      }),
    );
    for (const [key, placed] of cells) {
      const shape = pieces.get(key)?.shape;
      if (!shape) continue;
      if (shapeProblem(shape)) return `uses piece "${key}", whose shape is not usable`;
      const size = cellsFromShape(shape).length;
      if (placed.length !== size) {
        return `has ${placed.length} cells marked "${key}", but the shape of piece "${key}" has ${size}`;
      }
      if (!formsPiece(placed, shape)) {
        return `has cells marked "${key}" that do not form piece "${key}" in any rotation or flip`;
      }
    }
    return null;
  });
}

export function parseStackedPuzzles(source: PuzzleSource): ParsedPuzzles {
  return parse(source, [], (layers) => {
    const empty = layers.findIndex((layer) => !layer.length);
    if (empty >= 0) return `has an empty layer (layer ${empty + 1})`;
    const ragged = layers.findIndex((layer) => new Set(layer.map((line) => line.length)).size !== 1);
    if (ragged >= 0) return `has rows of different lengths in layer ${ragged + 1}`;
    return null;
  });
}
