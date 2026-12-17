import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { FileSectionId, PuzzleSource } from "@/models/puzzle";
import { emptyDefinitions, parseDefinitions } from "./definitions";
import { PuzzleFilesError } from "./puzzle-files-error";

export interface IPuzzleFilesClient {
  read(section: FileSectionId): Promise<PuzzleSource>;
}

const DEFINITIONS_FILE = "pieces.toml";
const MAX_FILE_BYTES = 1024 * 1024;

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}

export class FsPuzzleFilesClient implements IPuzzleFilesClient {
  constructor(private readonly root: string) {}

  async read(section: FileSectionId): Promise<PuzzleSource> {
    const directory = path.resolve(this.root, section);
    let names: string[];
    try {
      names = await readdir(directory);
    } catch (error) {
      if (isMissing(error)) return { directory, ...emptyDefinitions(), files: [] };
      throw new PuzzleFilesError(`${directory}: ${(error as Error).message}`, { cause: error });
    }

    const gridNames = names.filter((name) => name.toLowerCase().endsWith(".txt")).sort();
    const definitions = names.includes(DEFINITIONS_FILE)
      ? parseDefinitions(await this.readText(directory, DEFINITIONS_FILE))
      : emptyDefinitions();
    if (gridNames.length && !names.includes(DEFINITIONS_FILE)) {
      throw new PuzzleFilesError(`${directory}: add a ${DEFINITIONS_FILE} that defines the pieces`);
    }

    const files = await Promise.all(
      gridNames.map(async (fileName) => ({ fileName, text: await this.readText(directory, fileName) })),
    );
    return { directory, ...definitions, files };
  }

  private async readText(directory: string, fileName: string): Promise<string> {
    try {
      const content = await readFile(path.join(directory, fileName));
      if (content.byteLength > MAX_FILE_BYTES) throw new PuzzleFilesError(`${fileName}: larger than 1 MB`);
      return content.toString("utf8");
    } catch (error) {
      if (error instanceof PuzzleFilesError) throw error;
      throw new PuzzleFilesError(`${fileName}: ${(error as Error).message}`, { cause: error });
    }
  }
}
