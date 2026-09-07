# @rblocks/core

This is the rblocks core framework and includes the visual editor, Yjs-based collaboration runtime, and the UI kit.
The core package is Framework-agnostic and can be used with any React 19-compatible framework.

## Install

New projects start with `pnpm create @rblocks my-site`, which installs this package together with `@rblocks/next` and the matching backend image.

```sh
pnpm add @rblocks/core @rblocks/next
```

Peer dependencies: `react` and `react-dom` 19. Import `@rblocks/core/style.css` once in the root layout and set `"browserslist": ["baseline 2024"]` in your `package.json` so the bundler keeps `light-dark()` intact; everything else is a subpath entry such as `@rblocks/core/schema`, `@rblocks/core/app` or `@rblocks/core/cms/static`.

## Documentation

- Docs: https://bowlingx.github.io/rblocks
- Repository: https://github.com/BowlingX/rblocks

## Attribution

Thank you, [Roxy Velez](https://www.roxyvelez.com/) for contributing the rblocks Logo
