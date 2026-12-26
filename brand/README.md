# Brand

The reactive blocks logo: the full name with the symbol as its r, or below 80 px of width the symbol alone. The letters are drawings: use these files, never retype them. [`logo-guide.pdf`](logo-guide.pdf) shows every version, the clear space and the smallest sizes.

| Folder                | Content                                                                    |
| --------------------- | -------------------------------------------------------------------------- |
| [`logo/`](logo)       | `logo` and `symbol`, each for `light` and `dark` backgrounds, black, white |
| [`profile/`](profile) | Square pictures for social media and GitHub                                |

| Colour | Hex       | Use                                          |
| ------ | --------- | -------------------------------------------- |
| Lime   | `#C6F600` | "blocks" and the symbol on dark backgrounds  |
| Olive  | `#758F00` | "blocks" and the symbol on light backgrounds |
| Ink    | `#0B0B0C` | "reactive" on light backgrounds              |
| Paper  | `#EDEEF1` | "reactive" on dark backgrounds               |

`reactive-blocks-logo-dark-adaptive.svg` is the dark logo for the README on GitHub: it takes the light colours where the page around it is light.

In code, `LogoLockup` and `Logo` from `@rblocks/core/ui/layout/logo` draw the logo, and `@rblocks/core/brand` gives it as an SVG string or data URI. Their outlines are in [`packages/core/src/brand`](../packages/core/src/brand); change them together with the files here.

## License

The files in this folder are not part of the open source license ([MPL-2.0](../LICENSE.md)). Copyright (c) David Heidrich.

The logo may be used and redistributed unmodified as part of reactive blocks.
