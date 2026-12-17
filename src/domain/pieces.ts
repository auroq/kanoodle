export type Cell = readonly [col: number, row: number];

export const EMPTY = ".";
export const FILLED = "#";

function normalize(cells: Cell[]): string {
  const minCol = Math.min(...cells.map(([col]) => col));
  const minRow = Math.min(...cells.map(([, row]) => row));
  return cells
    .map(([col, row]) => [col - minCol, row - minRow] as const)
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
    .map(([col, row]) => `${col},${row}`)
    .join(" ");
}

export function cellsFromShape(shape: string[]): Cell[] {
  return shape.flatMap((line, row) =>
    [...line].flatMap((char, col) => (char === FILLED ? [[col, row] as const] : [])),
  );
}

export function shapeProblem(shape: string[]): string | null {
  const unknown = [...new Set(shape.join(""))].filter((char) => char !== FILLED && char !== EMPTY);
  if (unknown.length) return `shape may only use "${FILLED}" and "${EMPTY}", found "${unknown[0]}"`;
  if (!cellsFromShape(shape).length) return "shape has no filled cells";
  return null;
}

export function orientations(cells: Cell[]): Set<string> {
  const result = new Set<string>();
  for (const flipped of [false, true]) {
    let current = flipped ? cells.map(([col, row]) => [-col, row] as const) : cells;
    for (let turn = 0; turn < 4; turn += 1) {
      result.add(normalize(current));
      current = current.map(([col, row]) => [-row, col] as const);
    }
  }
  return result;
}

export function formsPiece(cells: Cell[], shape: string[]): boolean {
  return orientations(cellsFromShape(shape)).has(normalize(cells));
}
