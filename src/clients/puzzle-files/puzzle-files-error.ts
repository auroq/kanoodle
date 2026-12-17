export class PuzzleFilesError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "PuzzleFilesError";
  }
}
