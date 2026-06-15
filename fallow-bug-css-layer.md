# Bug: CSS Modules parser extracts cascade-layer sub-names as exported classes

**Tool:** fallow 2.76.0
**Component:** CSS Modules dead-code analysis

## Summary

When a `.module.css` file declares a nested CSS cascade layer using the
dot-separated sub-layer syntax — `@layer foo.bar { … }` — fallow's CSS Modules
parser tokenises the dot in the layer name as the start of a class selector.
The second segment (`bar`) is registered as an exported CSS Modules class with
`line: 1, col: 0`. Because nothing references that class, fallow then reports
it as an unused export.

This is a CSS-grammar misread, not a real dead-code finding.

## Reproduction

```css
/* example.module.css */
@layer foo;
@layer foo.bar, foo.baz;

@layer foo.bar {
  .root { color: red; }
}

@layer foo.baz {
  .pressed { color: blue; }
}
```

A consumer that imports the module:

```ts
import styles from './example.module.css'

document.body.classList.add(styles.root)
document.body.classList.add(styles.pressed)
```

Run `fallow analyze` (or `fallow dead-code`) on the project.

## Expected

- `@layer name.subname { … }` should not contribute any class export.
- Only `.name { … }` selectors inside the at-rule's body should produce
  CSS Modules exports.
- The example above should report **zero** dead-code findings.

## Actual

Fallow reports:

```
example.module.css:1 unused-export 'bar'
example.module.css:1 unused-export 'baz'
```

These are not class names. They are sub-segments of the cascade-layer name in
the `@layer` at-rule prelude.

The `line: 1, col: 0` location suggests the layer-name tokens are bucketed at
the start of the file rather than at their actual position, which is consistent
with the names being captured from a top-level scan rather than a structural
parse.

## Evidence from a real codebase

In the [Blocks](https://github.com/bowlingx/blocks) monorepo, the design system
uses nested layers throughout. Across 50 `.module.css` files using the
`@layer blocks.<sub> { … }` shape, fallow flagged **79 phantom exports**:

| `export_name` | count | source |
| --- | --- | --- |
| `components` | 67 | `@layer blocks.components { … }` |
| `modifiers` | 12 | `@layer blocks.modifiers { … }` |

Every flagged file has the same shape:

```css
@layer blocks.components {
  .root { /* … */ }
}

@layer blocks.modifiers {
  .panel { /* … */ }
}
```

The actual `.root` / `.panel` class exports are extracted correctly. Only the
layer-name segments are spurious.

## Workaround

Two options, both with real costs:

1. **Flatten the layer name** (`@layer blocks-components { … }` with a dash).
   This eliminates the false positive but **loses the consumer-facing benefit
   of nested layers** — consumers can no longer position the whole library
   with a single `@layer blocks` name; they would have to enumerate each
   sub-layer in their global cascade order.

2. **Add the package to `publicPackages`** in `.fallowrc.json`. This silences
   the false positives by treating the whole package as a library — but it
   also silences any genuine unused-export findings in non-CSS files, so it
   isn't a targeted fix.

## Suggested fix

Skip the contents of `@layer` at-rule preludes when scanning for class
selectors. Equivalently: only collect class selectors from inside `{ … }`
blocks, and treat the prelude tokens between `@layer` and the opening `{`
as opaque.

A test fixture that exercises this:

```css
@layer one.two.three {
  .real-class { color: red; }
}
@layer alpha, beta.gamma;
.another-class {}
```

Should export exactly `{ realClass, anotherClass }`, not
`{ two, three, beta, gamma, realClass, anotherClass }`.

## Spec reference

CSS Cascading and Inheritance Level 5, §6.4.3 [Nested Cascade
Layers](https://www.w3.org/TR/css-cascade-5/#layering): `@layer name.sub-name`
declares a sub-layer. The dot is part of the layer-name grammar — not a
selector.

## Why it matters

The dot-separated layer syntax is the recommended shape for component
libraries that want consumers to position the whole library with a single
layer name (the entire reason consumers adopt cascade layers in the first
place). Flagging every `@layer foo.bar { … }` as having a phantom `.bar`
export discourages adoption of the modern syntax.
