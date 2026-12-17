export const CELL = 48;
export const MARGIN = 14;
export const GAP = 5;
export const LAYER_GAP = 12;
export const EMPTY = ".";

export interface BoardCell {
  key: string | null;
  col: number;
  row: number;
  cx: number;
  cy: number;
}

export interface BoardLink {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface BoardLayer {
  x: number;
  y: number;
  width: number;
  height: number;
  cells: BoardCell[];
  links: BoardLink[];
}

export interface BoardLayout {
  width: number;
  height: number;
  layers: BoardLayer[];
}

const DARK_INK = "#000000";
const LIGHT_INK = "#ffffff";

function channels(color: string): [number, number, number] | null {
  let value = color.trim().replace(/^#/, "");
  if (value.length === 3 || value.length === 4) value = [...value].map((char) => char + char).join("");
  if (!/^([0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) return null;
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16) / 255) as [number, number, number];
}

function luminance([red, green, blue]: [number, number, number]): number {
  const linear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

export function contrast(first: string, second: string): number {
  const [a, b] = [first, second].map((color) => luminance(channels(color) ?? [0, 0, 0]));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function inkFor(color: string): string {
  if (!channels(color)) return LIGHT_INK;
  return contrast(color, DARK_INK) >= contrast(color, LIGHT_INK) ? DARK_INK : LIGHT_INK;
}

export function layoutBoard(layers: string[][]): BoardLayout {
  const sizes = layers.map((layer) => ({
    width: Math.max(0, ...layer.map((line) => [...line].length)) * CELL + 2 * MARGIN,
    height: layer.length * CELL + 2 * MARGIN,
  }));
  const width = Math.max(0, ...sizes.map((size) => size.width));
  let top = 0;

  const placed = layers.map((layer, index): BoardLayer => {
    const size = sizes[index];
    const x = (width - size.width) / 2;
    const y = top;
    top += size.height + LAYER_GAP;
    const grid = layer.map((line) => [...line]);
    const centre = (col: number, row: number) => ({
      cx: x + MARGIN + col * CELL + CELL / 2,
      cy: y + MARGIN + row * CELL + CELL / 2,
    });
    const cells: BoardCell[] = [];
    const links: BoardLink[] = [];

    grid.forEach((line, row) =>
      line.forEach((char, col) => {
        const here = centre(col, row);
        cells.push({ key: char === EMPTY ? null : char, col, row, ...here });
        if (char === EMPTY) return;
        for (const [nextCol, nextRow] of [[col + 1, row], [col, row + 1]]) {
          if (grid[nextRow]?.[nextCol] !== char) continue;
          const there = centre(nextCol, nextRow);
          links.push({ key: char, x1: here.cx, y1: here.cy, x2: there.cx, y2: there.cy });
        }
      }),
    );
    return { x, y, ...size, cells, links };
  });

  return { width, height: Math.max(0, top - LAYER_GAP), layers: placed };
}
