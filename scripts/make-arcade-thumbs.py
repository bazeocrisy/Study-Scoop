#!/usr/bin/env python3
"""Makes the small shop pictures for the Math Arcade Rewards screen.

The shop shows 32 swatches (stadiums, bats, jerseys, ships, cars, tracks, courts, basketballs). Each used to download the full-size game
picture (up to 780 KB each, 5 to 6 MB in all). This script makes a 160 x 112 WebP copy of each one,
games/math-arcade/art/thumb-<picture>.webp, and the shop shows those instead. The game pictures are not changed.

  backgrounds (stadiums)   the middle of the picture, cropped to 10:7
  tracks                   the start of the strip (its left end), cropped to 10:7
  sprite sheets            the first frame only
  pictures with alpha      trimmed to what is drawn, then fitted inside the box with a small margin

Run from the repository root after a shop picture changes:  python3 scripts/make-arcade-thumbs.py
Needs Pillow (PIL) with WebP support. tests/unit/math-arcade.test.js checks that every shop picture has its thumbnail.
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCADE = os.path.join(ROOT, 'games', 'math-arcade')
W, H = 160, 112
MARGIN = 6
# The same picture families as SHOP_ART in games/math-arcade/rewards.js.
PREFIXES = ('derby-stadium-', 'derby-bat-', 'derby-batter-', 'galaxy-ship-', 'racers-car-', 'racers-bg-', 'hoops-court-', 'hoops-ball-')


def thumb(meta):
    img = Image.open(os.path.join(ARCADE, meta['file']))
    frames = meta.get('frames')
    if frames:
        img = img.crop((0, 0, frames['frameWidth'], img.height))
    if meta.get('transparent'):
        img = img.convert('RGBA')
        box = img.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()
        if box:
            img = img.crop(box)
        scale = min((W - 2 * MARGIN) / img.width, (H - 2 * MARGIN) / img.height)
        small = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.LANCZOS)
        out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        out.paste(small, ((W - small.width) // 2, (H - small.height) // 2), small)
        return out
    img = img.convert('RGB')
    want = round(img.height * W / H)
    left = 0 if meta['id'].startswith('racers-bg-') else max(0, (img.width - want) // 2)
    return img.crop((left, 0, min(img.width, left + want), img.height)).resize((W, H), Image.LANCZOS)


def main():
    with open(os.path.join(ARCADE, 'asset-manifest.json'), encoding='utf-8') as f:
        assets = json.load(f)['assets']
    picked = [a for a in assets if a['id'].startswith(PREFIXES) and a.get('status') == 'installed']
    total_full = total_small = 0
    for meta in picked:
        dest = os.path.join(ARCADE, 'art', f"thumb-{meta['id']}.webp")
        thumb(meta).save(dest, 'WEBP', quality=82, method=6)
        total_full += os.path.getsize(os.path.join(ARCADE, meta['file']))
        total_small += os.path.getsize(dest)
    print(f'{len(picked)} thumbnails, {total_small} bytes in all (the full pictures: {total_full} bytes)')
    return 0 if len(picked) == 32 else 1


if __name__ == '__main__':
    sys.exit(main())

