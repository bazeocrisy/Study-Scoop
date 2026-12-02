# Fonts

Self-hosted so no request leaves the site (DECISIONS D16). Only the `.woff2` files are published.

| File | Font | Licence |
|---|---|---|
| `atkinson-hyperlegible-400.woff2`, `atkinson-hyperlegible-700.woff2` | Atkinson Hyperlegible (Braille Institute), Latin subset | SIL Open Font License 1.1 |
| `baloo-2.woff2` | Baloo 2 (Ek Type), Latin subset, variable weight | SIL Open Font License 1.1 |
| `fredoka-500.woff2`, `fredoka-700.woff2` | Fredoka (The Fredoka Project Authors), Latin subset | SIL Open Font License 1.1 |

All licences: https://openfontlicense.org. The first two downloaded from Google Fonts (fonts.gstatic.com) on 2026-10-18; Fredoka added 2026-12-02 via the `@fontsource/fredoka` npm package (same upstream font, same licence) for the Math Galaxy game, which previously loaded Fredoka from fonts.googleapis.com — moved here so the game ships with no outside requests, same as every other published page.
