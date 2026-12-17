import { beforeEach, describe, expect, it } from "vitest";
import { NotFoundError } from "@/models/errors";
import { FakePhotos } from "@testing/helpers/fakes";
import { ReadPhotoCommand } from "./read-photo";

describe("when reading a photo", () => {
  let photos: FakePhotos;
  let command: ReadPhotoCommand;

  beforeEach(() => {
    photos = new FakePhotos();
    photos.files["thumbs/001.jpg"] = { bytes: new Uint8Array([1, 2, 3]), contentType: "image/jpeg" };
    command = new ReadPhotoCommand(photos);
  });

  it("should return the photo", async () => {
    expect((await command.execute("thumbs", "001.jpg")).contentType).toBe("image/jpeg");
  });

  describe("and there is no such photo", () => {
    it("should say it was not found", async () => {
      await expect(command.execute("thumbs", "999.jpg")).rejects.toBeInstanceOf(NotFoundError);
    });
  });
});
