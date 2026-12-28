# Math Arcade artwork

Final artwork goes in this folder. Every slot (file name, size, ratio, transparency, placement, sprite frames) is listed in
`../asset-manifest.json` and explained in `docs/MATH-ARCADE.md`.

To install a picture: save it here with the exact file name and size from the manifest, then change that entry's
`"status"` from `"pending"` to `"installed"`. Until then the game draws its own temporary picture in the same place.

Installed: 40 of 51 (the 11 Basketball Shootout slots are pending) (listed with their placement numbers in `docs/MATH-ARCADE.md`, section 13.2). A unit test checks
that the pictures in this folder are exactly the slots marked installed, at the sizes the manifest gives. A picture is
downloaded the first time a screen needs it. To take one out of use, set its status back to `"pending"`; the game draws
that slot by code again.

Shop thumbnails (D63): `thumb-<id>.webp`, 160 x 112, one for each picture shown in the Rewards shop, so that screen
downloads about 100 KB instead of every full-size picture. Make them again after changing a picture with
`python3 scripts/make-arcade-thumbs.py`; the build verifier checks that each is published and small.

Basketball Shootout (D64): 11 more slots are `pending` and drawn by code until supplied: `card-hoops.webp`, four
`hoops-court-*.webp` backgrounds, `hoops-hoop.png`, the 5-frame `hoops-player.png` sheet and four `hoops-ball-*.png`.
Sizes and placement are in the manifest and in `docs/MATH-ARCADE.md` section 15.
