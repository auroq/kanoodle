import { readFile } from "node:fs/promises";
import path from "node:path";
import type { PhotoFile, PhotoPuzzle } from "@/models/puzzle";

export interface IPhotoCatalogClient {
  list(): Promise<PhotoPuzzle[]>;
  readImage(group: string, fileName: string): Promise<PhotoFile | null>;
}

export class PhotoCatalogError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "PhotoCatalogError";
  }
}

const GROUPS = ["thumbs", "crops", "pages"];
const IMAGE_NAME = /^[A-Za-z0-9_-]+\.jpg$/;

interface CatalogEntry {
  number: number;
  kind: string;
  spread: number;
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

export class FsPhotoCatalogClient implements IPhotoCatalogClient {
  constructor(private readonly directory: string | null) {}

  async list(): Promise<PhotoPuzzle[]> {
    if (!this.directory) return [];
    const file = path.join(this.directory, "catalog.json");
    let entries: unknown;
    try {
      entries = (JSON.parse(await readFile(file, "utf8")) as { puzzles?: unknown }).puzzles;
    } catch (error) {
      throw new PhotoCatalogError(`${file}: ${(error as Error).message}`, { cause: error });
    }
    if (!Array.isArray(entries)) throw new PhotoCatalogError(`${file}: expected a "puzzles" list`);

    return (entries as CatalogEntry[]).map((entry) => {
      if (!Number.isInteger(entry?.number) || !Number.isInteger(entry?.spread)) {
        throw new PhotoCatalogError(`${file}: every puzzle needs a number and a spread`);
      }
      const name = pad(entry.number, 3);
      return {
        number: entry.number,
        section: entry.kind === "3d" ? "photo-stacked" : "photo-flat",
        image: {
          thumb: `/api/photos/thumbs/${name}.jpg`,
          full: `/api/photos/crops/${name}.jpg`,
          page: `/api/photos/pages/spread-${pad(entry.spread, 2)}.jpg`,
        },
      };
    });
  }

  async readImage(group: string, fileName: string): Promise<PhotoFile | null> {
    if (!this.directory || !GROUPS.includes(group) || !IMAGE_NAME.test(fileName)) return null;
    try {
      return { bytes: await readFile(path.join(this.directory, group, fileName)), contentType: "image/jpeg" };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw new PhotoCatalogError(`${group}/${fileName}: ${(error as Error).message}`, { cause: error });
    }
  }
}
