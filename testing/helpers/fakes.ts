import type { IPhotoCatalogClient } from "@/clients/photo-catalog";
import type { IProgressClient } from "@/clients/progress";
import type { IPuzzleFilesClient } from "@/clients/puzzle-files";
import type { FileSectionId, PhotoFile, PhotoPuzzle, ProgressRecord, PuzzleSource, SectionId } from "@/models/puzzle";
import { flatSource, stackedSource } from "./fixtures";

export class FakePuzzleFiles implements IPuzzleFilesClient {
  sources: Record<FileSectionId, PuzzleSource | Error> = { flat: flatSource({}), stacked: stackedSource({}) };

  async read(section: FileSectionId): Promise<PuzzleSource> {
    const source = this.sources[section];
    if (source instanceof Error) throw source;
    return source;
  }
}

export class FakeProgress implements IProgressClient {
  records: ProgressRecord[] = [];

  async list(section: SectionId): Promise<ProgressRecord[]> {
    return this.records.filter((record) => record.section === section);
  }

  async find(section: SectionId, name: string): Promise<ProgressRecord | null> {
    return this.records.find((record) => record.section === section && record.name === name) ?? null;
  }

  async save(record: ProgressRecord): Promise<void> {
    this.records = [...this.records.filter((other) => other.section !== record.section || other.name !== record.name), record];
  }
}

export class FakePhotos implements IPhotoCatalogClient {
  puzzles: PhotoPuzzle[] = [];
  files: Record<string, PhotoFile> = {};

  async list(): Promise<PhotoPuzzle[]> {
    return this.puzzles;
  }

  async readImage(group: string, fileName: string): Promise<PhotoFile | null> {
    return this.files[`${group}/${fileName}`] ?? null;
  }
}
