# Math Arcade artwork

Final artwork goes in this folder. Every slot (file name, size, ratio, transparency, placement, sprite frames) is listed in
`../asset-manifest.json` and explained in `docs/MATH-ARCADE.md`.

To install a picture: save it here with the exact file name and size from the manifest, then change that entry's
`"status"` from `"pending"` to `"installed"`. Until then the game draws its own temporary picture in the same place.

Installed so far: 18 of 40 (listed in `docs/MATH-ARCADE.md`, section 9). A unit test checks that the pictures in this
folder are exactly the slots marked installed, at the sizes the manifest gives.
