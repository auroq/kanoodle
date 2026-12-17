export interface NamedGrid {
  name: string;
  rows: string[];
}

const NAME_PREFIX = "#";

export function splitGrids(text: string, defaultName: string): NamedGrid[] {
  const blocks: { name: string | null; rows: string[] }[] = [];
  let name: string | null = null;
  let rows: string[] = [];

  const close = () => {
    if (rows.length) blocks.push({ name, rows });
    name = null;
    rows = [];
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) close();
    else if (line.startsWith(NAME_PREFIX)) {
      if (rows.length) close();
      name = line.slice(NAME_PREFIX.length).trim() || null;
    } else rows.push(line);
  }
  close();

  const numbered = blocks.length > 1;
  return blocks.map((block, index) => ({
    name: block.name ?? (numbered ? `${defaultName}-${index + 1}` : defaultName),
    rows: block.rows,
  }));
}

const LAYER_SEPARATOR = /^-+$/;

export function splitLayers(rows: string[]): string[][] {
  const layers: string[][] = [[]];
  for (const row of rows) {
    if (LAYER_SEPARATOR.test(row)) layers.push([]);
    else layers[layers.length - 1].push(row);
  }
  return layers;
}
