# @rblocks/core

The rblocks framework: the schema system (`defineComponent`, fields), the visual editor, the Yjs-based collaboration runtime, and the UI kit. Framework-agnostic React 19, hosted by an app such as the one `npx @rblocks/create-app my-app` scaffolds.

## Install

The package is published privately under the `@rblocks` npm organization. Installing it needs an npm account with access to the scope, or a read-only granular access token in `~/.npmrc`.

```sh
pnpm add @rblocks/core @rblocks/mcp
```

Peer dependencies: `react` and `react-dom` 19. Import `@rblocks/core/style.css` once in the root layout; everything else is a subpath entry such as `@rblocks/core/schema`, `@rblocks/core/app` or `@rblocks/core/cms/static`. The package ships prebuilt ESM with type declarations and runs in Next.js 16 without `transpilePackages`.

## Documentation

- Docs: https://bowlingx.github.io/rblocks
- Repository: https://github.com/BowlingX/rblocks (the reference host app is `packages/next-integration`)
