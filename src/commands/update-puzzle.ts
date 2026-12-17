import type { IProgressClient } from "@/clients/progress";
import { BadRequestError, NotFoundError } from "@/models/errors";
import { isSectionId, MAX_NOTE_LENGTH, type PuzzleUpdate, type TrackedPuzzle } from "@/models/puzzle";
import type { IListPuzzlesCommand } from "./list-puzzles";

export interface IUpdatePuzzleCommand {
  execute(section: string, name: string, update: unknown): Promise<TrackedPuzzle>;
}

export type Clock = () => Date;

function validate(update: unknown): PuzzleUpdate {
  if (typeof update !== "object" || update === null || Array.isArray(update)) {
    throw new BadRequestError("the update must be an object");
  }
  const { solved, note } = update as Record<string, unknown>;
  if (solved === undefined && note === undefined) throw new BadRequestError("give solved, note, or both");
  if (solved !== undefined && typeof solved !== "boolean") throw new BadRequestError("solved must be true or false");
  if (note !== undefined && (typeof note !== "string" || note.length > MAX_NOTE_LENGTH)) {
    throw new BadRequestError(`note must be text of at most ${MAX_NOTE_LENGTH} characters`);
  }
  return { solved, note };
}

export class UpdatePuzzleCommand implements IUpdatePuzzleCommand {
  constructor(
    private readonly puzzles: IListPuzzlesCommand,
    private readonly progress: IProgressClient,
    private readonly clock: Clock = () => new Date(),
  ) {}

  async execute(section: string, name: string, update: unknown): Promise<TrackedPuzzle> {
    const { solved, note } = validate(update);
    if (!isSectionId(section)) throw new NotFoundError(`no section called "${section}"`);
    const snapshot = await this.puzzles.execute();
    const puzzle = snapshot.sections.find((candidate) => candidate.id === section)?.puzzles.find((candidate) => candidate.name === name);
    if (!puzzle) throw new NotFoundError(`no puzzle called "${name}" in ${section}`);

    const solvedAt =
      solved === undefined ? puzzle.solvedAt : solved ? (puzzle.solvedAt ?? this.clock().toISOString()) : null;
    const updated: TrackedPuzzle = { ...puzzle, solved: solvedAt !== null, solvedAt, note: note ?? puzzle.note };
    await this.progress.save({
      section,
      name,
      digest: puzzle.digest,
      solvedAt: updated.solvedAt,
      note: updated.note,
    });
    return updated;
  }
}
