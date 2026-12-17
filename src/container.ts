import { FsPhotoCatalogClient } from "@/clients/photo-catalog";
import { SqliteProgressClient } from "@/clients/progress";
import { FsPuzzleFilesClient } from "@/clients/puzzle-files";
import { type IListPuzzlesCommand, ListPuzzlesCommand } from "@/commands/list-puzzles";
import { type IReadPhotoCommand, ReadPhotoCommand } from "@/commands/read-photo";
import { type IUpdatePuzzleCommand, UpdatePuzzleCommand } from "@/commands/update-puzzle";
import { type AppConfig, loadConfig } from "@/config";

export interface Container {
  listPuzzles: IListPuzzlesCommand;
  updatePuzzle: IUpdatePuzzleCommand;
  readPhoto: IReadPhotoCommand;
  dispose(): void;
}

export function createContainer(config: AppConfig): Container {
  const progress = new SqliteProgressClient(config.databasePath);
  const photos = new FsPhotoCatalogClient(config.photosDir);
  const listPuzzles = new ListPuzzlesCommand(new FsPuzzleFilesClient(config.puzzlesDir), progress, photos);
  return {
    listPuzzles,
    updatePuzzle: new UpdatePuzzleCommand(listPuzzles, progress),
    readPhoto: new ReadPhotoCommand(photos),
    dispose: () => progress.close(),
  };
}

const shared = globalThis as typeof globalThis & { __puzzleTrackerContainer?: Container };
const local: { container?: Container } = {};
const store = process.env.NODE_ENV === "development" ? local : shared;

export function getContainer(): Container {
  const key = store === local ? "container" : "__puzzleTrackerContainer";
  const slot = store as Record<string, Container | undefined>;
  slot[key] ??= createContainer(loadConfig());
  return slot[key];
}

export function setContainer(container: Container | undefined): void {
  const key = store === local ? "container" : "__puzzleTrackerContainer";
  const slot = store as Record<string, Container | undefined>;
  slot[key]?.dispose();
  slot[key] = container;
}
