# Brand

The reactive blocks logo. The letters are drawings: use these files, never retype them. [`logo-guide.pdf`](logo-guide.pdf) shows every version, the clear space and the smallest sizes.

| Folder                | Content                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------- |
| [`logo/`](logo)       | `horizontal`, `vertical` and `symbol`, each for `light` and `dark` backgrounds, black, white |
| [`profile/`](profile) | Square pictures for social media and GitHub                                                  |

| Colour | Hex       | Use                          |
| ------ | --------- | ---------------------------- |
| Lime   | `#C6F600` | Symbol on dark backgrounds   |
| Olive  | `#758F00` | Symbol on light backgrounds  |
| Ink    | `#0B0B0C` | Letters on light backgrounds |
| Paper  | `#EDEEF1` | Letters on dark backgrounds  |

In code, `LogoLockup` and `Logo` from `@rblocks/core/ui/layout/logo` draw the logo, and `@rblocks/core/brand` gives it as an SVG string or data URI. Their outlines are in [`packages/core/src/brand`](../packages/core/src/brand); change them together with the files here.
