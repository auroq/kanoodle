import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export interface TempDir {
  path: string;
  write(relative: string, content: string | Uint8Array): Promise<string>;
  remove(): Promise<void>;
}

export async function makeTempDir(): Promise<TempDir> {
  const root = await mkdtemp(path.join(tmpdir(), "puzzle-tracker-"));
  return {
    path: root,
    async write(relative, content) {
      const target = path.join(root, relative);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, content);
      return target;
    },
    remove: () => rm(root, { recursive: true, force: true }),
  };
}

export const FLAT_PIECES = `[board]
cols = 4
rows = 3

[pieces.l]
label = "L"
color = "#ff8800"
shape = ["#.", "##"]

[pieces.d]
shape = ["##"]
`;

export const STACKED_PIECES = `[pieces.a]
color = "#ff0000"

[pieces.b]
label = "B"
color = "#0000ff"
`;

export async function writeSamplePuzzles(directory: TempDir, root = "puzzles"): Promise<void> {
  await directory.write(`${root}/flat/pieces.toml`, FLAT_PIECES);
  await directory.write(`${root}/flat/one.txt`, "# first\nl.dd\nll..\n....\n\n# second\n....\n..ll\n...l\n");
  await directory.write(`${root}/stacked/pieces.toml`, STACKED_PIECES);
  await directory.write(`${root}/stacked/towers.txt`, "# tower\na\n-\nab\n.b\n");
}
