import type { IPhotoCatalogClient } from "@/clients/photo-catalog";
import type { IProgressClient } from "@/clients/progress";
import { type IPuzzleFilesClient, PuzzleFilesError } from "@/clients/puzzle-files";
import { photoDigest, photoName } from "@/domain/photo-identity";
import { type ParsedPuzzles, parseFlatPuzzles, parseStackedPuzzles } from "@/domain/puzzle-parser";
import {
  DEFAULT_BOARD_STYLE,
  FILE_SECTIONS,
  type FileSectionId,
  PHOTO_SECTIONS,
  type ProgressRecord,
  type PuzzleDefinition,
  type PuzzleImage,
  type PuzzleSection,
  type PuzzleSource,
  type SectionId,
  type TrackedPuzzle,
  type TrackerSnapshot,
} from "@/models/puzzle";

export interface IListPuzzlesCommand {
  execute(): Promise<TrackerSnapshot>;
}

const PARSERS: Record<FileSectionId, (source: PuzzleSource) => ParsedPuzzles> = {
  flat: parseFlatPuzzles,
  stacked: parseStackedPuzzles,
};

function track(
  section: SectionId,
  puzzle: PuzzleDefinition,
  image: PuzzleImage | null,
  record: ProgressRecord | undefined,
): TrackedPuzzle {
  const solvedAt = record && record.digest === puzzle.digest ? record.solvedAt : null;
  return {
    section,
    name: puzzle.name,
    digest: puzzle.digest,
    layers: puzzle.layers,
    image,
    solved: solvedAt !== null,
    solvedAt,
    note: record?.note ?? "",
  };
}

export class ListPuzzlesCommand implements IListPuzzlesCommand {
  constructor(
    private readonly files: IPuzzleFilesClient,
    private readonly progress: IProgressClient,
    private readonly photos: IPhotoCatalogClient,
  ) {}

  async execute(): Promise<TrackerSnapshot> {
    const fileSections = await Promise.all(FILE_SECTIONS.map((section) => this.fileSection(section)));
    return { sections: [...fileSections, ...(await this.photoSections())] };
  }

  private async records(section: SectionId): Promise<Map<string, ProgressRecord>> {
    return new Map((await this.progress.list(section)).map((record) => [record.name, record]));
  }

  private async fileSection(id: FileSectionId): Promise<PuzzleSection> {
    let source: PuzzleSource;
    try {
      source = await this.files.read(id);
    } catch (error) {
      if (!(error instanceof PuzzleFilesError)) throw error;
      return { id, directory: null, problems: [error.message], style: DEFAULT_BOARD_STYLE, pieces: [], puzzles: [] };
    }
    const parsed = PARSERS[id](source);
    const records = await this.records(id);
    return {
      id,
      directory: source.directory,
      problems: parsed.problems,
      style: source.board.style,
      pieces: source.pieces,
      puzzles: parsed.puzzles.map((puzzle) => track(id, puzzle, null, records.get(puzzle.name))),
    };
  }

  private async photoSections(): Promise<PuzzleSection[]> {
    const photos = await this.photos.list();
    if (!photos.length) return [];
    return Promise.all(
      PHOTO_SECTIONS.map(async (id) => {
        const records = await this.records(id);
        const puzzles = photos
          .filter((photo) => photo.section === id)
          .map((photo) => {
            const definition = { name: photoName(photo.number), layers: [], digest: photoDigest(photo.number) };
            return track(id, definition, photo.image, records.get(definition.name));
          });
        return { id, directory: null, problems: [], style: DEFAULT_BOARD_STYLE, pieces: [], puzzles };
      }),
    );
  }
}
