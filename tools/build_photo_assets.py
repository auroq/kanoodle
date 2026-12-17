#!/usr/bin/env python3
import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageOps

PAGE_EDGE = 2400
CROP_EDGE = 1100
THUMB_EDGE = 360


def load_upright(photo_path, rotate_ccw):
    image = ImageOps.exif_transpose(Image.open(photo_path)).convert("RGB")
    if rotate_ccw:
        image = image.rotate(rotate_ccw, expand=True)
    return image


def fit(image, edge):
    copy = image.copy()
    copy.thumbnail((edge, edge), Image.LANCZOS)
    return copy


def build(photos_dir, catalog_path, out_dir):
    catalog = json.loads(Path(catalog_path).read_text())
    for name in ("pages", "crops", "thumbs"):
        (out_dir / name).mkdir(parents=True, exist_ok=True)

    by_spread = {}
    for puzzle in catalog["puzzles"]:
        by_spread.setdefault(puzzle["spread"], []).append(puzzle)

    for spread in catalog["spreads"]:
        source = photos_dir / spread["photo"]
        if not source.exists():
            print(f"missing photo: {source}", file=sys.stderr)
            return 1
        upright = load_upright(source, spread["rotate_ccw"])
        width, height = upright.size
        fit(upright, PAGE_EDGE).save(out_dir / "pages" / f"spread-{spread['id']:02d}.jpg", quality=85)
        for puzzle in by_spread.get(spread["id"], []):
            x0, y0, x1, y1 = puzzle["box"]
            crop = upright.crop((int(x0 * width), int(y0 * height), int(x1 * width), int(y1 * height)))
            name = f"{puzzle['number']:03d}.jpg"
            fit(crop, CROP_EDGE).save(out_dir / "crops" / name, quality=88)
            fit(crop, THUMB_EDGE).save(out_dir / "thumbs" / name, quality=80)
        print(f"spread {spread['id']:02d}: {len(by_spread.get(spread['id'], []))} puzzles")
    return 0


def main():
    parser = argparse.ArgumentParser(
        description="Turn the booklet photos into upright page images, per-puzzle crops and thumbnails."
    )
    parser.add_argument("--photos", type=Path, default=Path("photos"), help="directory holding the original photos")
    parser.add_argument("--catalog", type=Path, default=Path("data/catalog.json"), help="catalog with spreads and crop boxes")
    parser.add_argument("--out", type=Path, default=Path("data"), help="directory to write pages/, crops/ and thumbs/ into")
    args = parser.parse_args()
    return build(args.photos, args.catalog, args.out)


if __name__ == "__main__":
    sys.exit(main())
