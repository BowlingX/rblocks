# Bug: CSS `@import` does not resolve `package.json` `imports` map aliases

**Tool:** fallow 2.76.0
**Component:** CSS import resolution / dead-code analysis

## Summary

Node's
[subpath imports](https://nodejs.org/api/packages.html#subpath-imports)
(`#…` specifiers declared under `package.json` `"imports"`) are resolved by
Vite, Next.js / postcss, and TypeScript inside both `.ts`/`.tsx` and `.css`
files. Fallow honours these aliases for JS/TS imports but treats CSS `@import`
specifiers as relative paths, so `@import '#preamble.css'` is reported as
unresolved even when the alias is declared in the package's `package.json`.

## Reproduction

`packages/core/package.json`:

```jsonc
{
  "imports": {
    "#preamble.css": { "default": "./src/preamble.css" },
    "#*.css": { "default": "./src/*.css" }
  }
}
```

`packages/core/src/preamble.css` exists.

`packages/core/.storybook/styles.css`:

```css
@import '#preamble.css';
```

Equivalent TS file (works fine in fallow):

```ts
// packages/core/.storybook/preview.tsx
import '#preamble.css'   //  ← fallow resolves this correctly
```

Run `fallow analyze`.

## Expected

Both the CSS and the TS import should resolve to
`packages/core/src/preamble.css` because Node's resolution algorithm — and
every bundler that follows it (Vite, Next.js postcss pipeline, Storybook's
Vite builder) — applies the same `imports` map for both.

## Actual

Fallow reports the CSS import as unresolved:

```
packages/core/.storybook/styles.css:1 unresolved-import './#preamble.css'
```

Note the spurious `./` prefix on the specifier in the diagnostic. The
specifier in the source is just `'#preamble.css'`; fallow appears to
relative-path-normalise before attempting resolution, which is what fails.

## Workaround

Several workarounds, none ideal:

1. **`publicPackages`** — declaring the workspace as a public library
   silences `unused-export` and `unused-file` for its API surface, but does
   **not** silence `unresolved-import`. Doesn't apply.

2. **`ignorePatterns: ["…/styles.css"]`** — excludes the whole file from
   analysis. This breaks the import graph: any file the excluded CSS imports
   becomes orphaned. In our case, ignoring `.storybook/styles.css` caused
   `src/ui/theme/color-schemes/shadcn.css` to be flagged as an unused file.
   Too coarse.

3. **Suppression comment** — `/* fallow-ignore-next-line unresolved-import */`
   is **not honoured in `.css` files**; the comment is ignored and fallow
   also flags it as a stale suppression. The suppression-comment syntax only
   works in JS/TS sources.

4. **Refresh the dead-code baseline** — this is what we shipped. The one
   `unresolved-import` finding is treated as an inherited (waived) finding
   and the audit gate exits clean. Works, but the underlying warning still
   appears in interactive runs and the baseline drifts over time.

## Suggested fix

Apply the same `imports`-map resolution that fallow already performs for
JS/TS imports to CSS `@import` and `url(…)` specifiers. The resolver needs:

1. Detect specifiers beginning with `#` inside `.css`/`.module.css` files.
2. Walk up to the nearest `package.json` containing an `imports` map.
3. Resolve via the standard algorithm (exact match, then pattern match with
   conditions).

A more focused alternative if reworking the CSS resolver is out of scope:
honour CSS-style suppression comments
(`/* fallow-ignore-next-line unresolved-import */`) inside `.css` files, so
projects can at least mark known false positives without resorting to a
baseline.

## Why it matters

The `imports` map is the standards-track mechanism for internal package
aliases in monorepos that don't want to ship a separate alias config to every
build tool. Storybook, Vite, Next.js, Vitest, and TypeScript all honour it
out of the box. Asking projects to either flatten their import paths or
maintain a baseline for every CSS-import-via-alias is friction for a pattern
that's otherwise transparent across the toolchain.

## Spec reference

- Node.js documentation:
  [Subpath imports](https://nodejs.org/api/packages.html#subpath-imports).
- The same algorithm is used by TypeScript when
  `"moduleResolution": "nodenext"` is set, and by Vite/Rollup via
  `resolve.alias` interpretation.
