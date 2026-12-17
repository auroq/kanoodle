import { chmod } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FsPuzzleFilesClient, PuzzleFilesError } from "@/clients/puzzle-files";
import type { PuzzleSource } from "@/models/puzzle";
import { FLAT_PIECES, makeTempDir, type TempDir } from "@testing/helpers/temp-dir";

describe("when reading a section's directory from disk", () => {
  let directory: TempDir;
  let client: FsPuzzleFilesClient;
  let source: PuzzleSource;

  beforeEach(async () => {
    directory = await makeTempDir();
    client = new FsPuzzleFilesClient(directory.path);
    await directory.write("flat/pieces.toml", FLAT_PIECES);
    await directory.write("flat/b.txt", "dd..\n....\n....\n");
    await directory.write("flat/a.txt", "....\ndd..\n....\n");
    await directory.write("flat/notes.md", "not a grid");
    source = await client.read("flat");
  });

  afterEach(async () => {
    await directory.remove();
  });

  it("should report the directory it read", () => {
    expect(source.directory).toBe(path.join(directory.path, "flat"));
  });

  it("should read the board from the pieces file", () => {
    expect([source.board.cols, source.board.rows]).toEqual([4, 3]);
  });

  it("should read the pieces from the pieces file", () => {
    expect(source.pieces.map((piece) => piece.key)).toEqual(["l", "d"]);
  });

  it("should return only the text files, in name order", () => {
    expect(source.files.map((file) => file.fileName)).toEqual(["a.txt", "b.txt"]);
  });

  it("should return the text of each file", () => {
    expect(source.files[1].text).toBe("dd..\n....\n....\n");
  });

  describe("and the directory does not exist", () => {
    it("should return an empty source", async () => {
      expect((await client.read("stacked")).files).toEqual([]);
    });
  });

  describe("and the directory exists but is empty", () => {
    it("should return no pieces", async () => {
      await directory.write("stacked/.keep", "");
      expect((await client.read("stacked")).pieces).toEqual([]);
    });
  });

  describe("and there are grids but no pieces file", () => {
    it("should ask for a pieces file", async () => {
      await directory.write("stacked/t.txt", "a\n");
      await expect(client.read("stacked")).rejects.toThrow(/add a pieces\.toml/);
    });
  });

  describe("and the pieces file is broken", () => {
    it("should raise the adapter's error", async () => {
      await directory.write("flat/pieces.toml", "[board\n");
      await expect(client.read("flat")).rejects.toBeInstanceOf(PuzzleFilesError);
    });
  });

  describe("and a grid file cannot be opened", () => {
    it("should raise the adapter's error naming the file", async () => {
      const locked = await directory.write("flat/locked.txt", "dd..\n");
      await chmod(locked, 0o000);
      await expect(client.read("flat")).rejects.toThrow(/locked\.txt/);
    });
  });

  describe("and a grid file is too large", () => {
    it("should refuse it", async () => {
      await directory.write("flat/huge.txt", "d".repeat(1024 * 1024 + 1));
      await expect(client.read("flat")).rejects.toThrow(/huge\.txt: larger than 1 MB/);
    });
  });
});
