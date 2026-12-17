import type { IPhotoCatalogClient } from "@/clients/photo-catalog";
import { NotFoundError } from "@/models/errors";
import type { PhotoFile } from "@/models/puzzle";

export interface IReadPhotoCommand {
  execute(group: string, fileName: string): Promise<PhotoFile>;
}

export class ReadPhotoCommand implements IReadPhotoCommand {
  constructor(private readonly photos: IPhotoCatalogClient) {}

  async execute(group: string, fileName: string): Promise<PhotoFile> {
    const photo = await this.photos.readImage(group, fileName);
    if (!photo) throw new NotFoundError("no such photo");
    return photo;
  }
}
