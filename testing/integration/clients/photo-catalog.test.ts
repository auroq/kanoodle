import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FsPhotoCatalogClient, PhotoCatalogError } from "@/clients/photo-catalog";
import { makeTempDir, type TempDir } from "@testing/helpers/temp-dir";

const CATALOG = JSON.stringify({
  puzzles: [
    { number: 7, kind: "2d", spread: 1 },
    { number: 181, kind: "3d", spread: 16 },
  ],
});

describe("when reading the photo catalog from disk", () => {
  let directory: TempDir;
  let client: FsPhotoCatalogClient;

  beforeEach(async () => {
    directory = await makeTempDir();
    await directory.write("catalog.json", CATALOG);
    await directory.write("thumbs/007.jpg", new Uint8Array([1, 2, 3]));
    await directory.write("secret.jpg", "nope");
    client = new FsPhotoCatalogClient(directory.path);
  });

  afterEach(async () => {
    await directory.remove();
  });

  it("should list a flat puzzle with its image addresses", async () => {
    expect((await client.list())[0]).toEqual({
      number: 7,
      section: "photo-flat",
      image: { thumb: "/api/photos/thumbs/007.jpg", full: "/api/photos/crops/007.jpg", page: "/api/photos/pages/spread-01.jpg" },
    });
  });

  it("should put a pyramid puzzle in the stacked photo section", async () => {
    expect((await client.list())[1].section).toBe("photo-stacked");
  });

  it("should read an image's bytes", async () => {
    expect((await client.readImage("thumbs", "007.jpg"))?.bytes).toEqual(Buffer.from([1, 2, 3]));
  });

  describe("and the image is not one it serves", () => {
    const cases = [
      { title: "a missing file", group: "thumbs", file: "999.jpg" },
      { title: "an unknown group", group: "elsewhere", file: "007.jpg" },
      { title: "a path that climbs out of the group", group: "thumbs", file: "../secret.jpg" },
      { title: "a group that climbs out of the directory", group: "..", file: "secret.jpg" },
      { title: "a file that is not a photo", group: "thumbs", file: "catalog.json" },
    ];

    cases.forEach(({ title, group, file }) => {
      it(`should return nothing for ${title}`, async () => {
        expect(await client.readImage(group, file)).toBeNull();
      });
    });
  });

  describe("and photos are turned off", () => {
    beforeEach(() => {
      client = new FsPhotoCatalogClient(null);
    });

    it("should list nothing", async () => {
      expect(await client.list()).toEqual([]);
    });

    it("should serve no images", async () => {
      expect(await client.readImage("thumbs", "007.jpg")).toBeNull();
    });
  });

  describe("and the catalog is unusable", () => {
    const cases = [
      { title: "a catalog that is not JSON", content: "{nope" },
      { title: "a catalog without a puzzle list", content: "{}" },
      { title: "a puzzle without a number", content: '{"puzzles":[{"kind":"2d","spread":1}]}' },
    ];

    cases.forEach(({ title, content }) => {
      it(`should raise the adapter's error for ${title}`, async () => {
        await directory.write("catalog.json", content);
        await expect(client.list()).rejects.toBeInstanceOf(PhotoCatalogError);
      });
    });
  });
});
