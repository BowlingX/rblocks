# Built-in "link" field (`@rblocks/core/fields`)

## Context

Blocks should ship built-in "CMS-like" fields on top of the existing custom-field integration (`createCustomField` + `defineCustomControls` + `CustomControlProvider`), exported from a new subpath separate from `@rblocks/core/schema` (schema stays server-safe; controls are client components). The first field is **`link`**: pick one or many documents from the document tree via `TreeSelect`, stored as `{ $link: true, id, slugPath }` (id = stable `document.id`; slugPath for rendering).

Decisions made with the user:
- **Snapshot semantics v1** — stored `slugPath` is captured at selection time; read-time re-resolution + cache-tag invalidation is a planned follow-up (see "Follow-up" below). The `$link` marker keeps that door open and is **mandatory**: backend serialization/resolution runs with an empty schema registry (`packages/backend/src/lib/serialize.ts:18`), so a value marker is the only schema-less detection mechanism (house pattern: `$list`, `$symbol-ref`). Verified the marker is a no-op today in `toYjs`, serialize, props-cache, `processPropsForRender`, and publish (verbatim copy).
- **Documents only** in v1 (no external URLs); the object shape stays open for a later discriminated union.
- **Expose consumer `customControls` on `WorkspaceConfigValue`/`Main`** in this PR (built-ins and consumer controls merge; built-ins use a `blocks:` name prefix and win on collision).

Verified constraints that shape the design:
- RJSF 6.5.2: `ArrayField` natively renders custom widgets for array values (`ArrayAsCustomWidget`, `@rjsf/core/lib/components/fields/ArrayField.js:142,660`) → multi works out of the box. `ObjectField` only supports `widget === 'hidden'` → single (object value) needs a theme `ObjectField` override.
- `TreeSelect` values are tree **rowIds**; only document nodes carry `documentId`/`slugPath` → map at the control boundary (pattern: `template-tree-select-control.tsx`).
- `useTreeCheckSelection` is cascade + "compact top-most" (structure-dependent, parents never independently selectable) → wrong for persisted links; multi needs a new **independent selection mode**.
- The inspector (`ComponentPropsForm`) currently mounts **no** `CustomControlProvider` — neither built-in nor consumer custom controls reach it today.
- `intl:extract` glob in `packages/core/package.json:53` does not cover `src/fields` — must be extended or strings silently drop.

## Code style

Per CLAUDE.md Comments Policy: no descriptive/banner comments; JSDoc only where it serves Storybook/docs generation (public builder options, control props, stories). Keep files small (folder of focused files), cva object form with `class:` arg, portals via `usePortalContainer()`, react-intl for all strings, types derived from codegen for GraphQL data.

Branch: fresh from `main` (`git checkout main && git pull`, then e.g. `feature/link-field`).

## Value shape & schema

```jsonc
// single (nullable), multi = array of the object (serialized items additionally carry "__id")
{ "$link": true, "id": "<document.id uuid>", "slugPath": "products/widgets" }
```

- Single: `z.object({ $link: z.literal(true), id: z.uuid(), slugPath: z.string() }).nullable().default(null)` — `.default(null)` required (`resolveStructuralDefaults` skips bare nullables). Fresh object instance per builder call (avoids `reused: 'ref'` `$defs` in `z.toJSONSchema`).
- Multi: `z.array(<same object>).default([])`.
- `slugPath` stored DB-verbatim (no leading slash). No display name stored (goes stale; editor re-resolves live from the tree).
- Component props via `PropsOf` need no new transform: `LinkFieldValue | null` / `LinkFieldValue[]`.

## Implementation

### 1. New export `packages/core/src/fields/` (server-safe entry)

- `src/fields/index.ts` — barrel: `link`, `LinkFieldValue`, `isLinkValue`, `linkHref`, `LINK_CONTROL_NAME = 'blocks:link'`, `LINK_LIST_CONTROL_NAME = 'blocks:linkList'`. **No client component in this module graph** (backend/next server code imports schemas). Type-only import of the control registry for typing is fine (erased).
- `src/fields/link/types.ts` — `interface LinkFieldValue { $link: true; id: string; slugPath: string }`.
- `src/fields/link/link.ts` — the builder. API mirrors `field.*` (`packages/core/src/schema/fields.ts:132`): overloaded on `multiple`:
  ```ts
  link(options?: LinkFieldOptions & { multiple?: false }): /* nullable object schema */
  link(options: LinkFieldOptions & { multiple: true }): /* array schema */
  // LinkFieldOptions: { label?, description?, placeholder? } (BaseFieldMeta subset)
  ```
  Internally use `createCustomField<typeof builtinControls>()` (type-only import) with `control: { name: LINK_CONTROL_NAME | LINK_LIST_CONTROL_NAME }` — dogfoods the compile-time value/control compatibility check.
- `src/fields/link/helpers.ts` — `isLinkValue(v): v is LinkFieldValue` (plain object, `$link === true`, string `id`); `linkHref(v): string | null` (`'/' + slugPath`; null-safe). Framework-agnostic — Next mapping is just passing the string to `next/link` in app components (no `next` import in core).

### 2. Client controls `packages/core/src/fields/controls/`

- `controls/index.ts` — `'use client'`; `export const builtinControls = defineCustomControls({ 'blocks:link': LinkControl, 'blocks:linkList': LinkListControl })`.
- `controls/link-control.tsx` + `controls/link-list-control.tsx` (+ shared `controls/use-link-tree.ts` for the common data/mapping logic):
  - Data: `useDocumentTreeData(undefined, 'cache-first')` (`cms/document-tree/use-document-tree-data.ts:22`) — read-only, shares the sidebar's Apollo cache entry. Labels via `useTreeNodeLabel` (deep import from `#editor/sidebar/tree-browser` to avoid a barrel cycle); icons Folder/FileText.
  - Mapping (pattern: `editor/sidebar/document-tree/template-tree-select-control.tsx:43-63`): stored `id` → rowId by scanning `allNodes` for matching `documentId`; `onValueChange` accepts only nodes with `documentId` + `slugPath` and writes `{ $link: true, id: documentId, slugPath }`.
  - Missing/deleted targets: stored ids that don't resolve in the tree stay in the value; multi renders them as removable chips labelled `"{slugPath} (missing)"` (`getMissingNodeLabel`), single shows the same text in the trigger. No silent data loss while the tree loads.

### 3. TreeSelect: independent selection mode

`packages/core/src/ui/form/tree-select/` + `packages/core/src/ui/tree/`:
- New `useTreeIndependentSelection` hook (sibling of `use-tree-check-selection.ts`, same return interface: `getState/toggle/value/clear`) — flat Set semantics, no cascade, no compact collapsing.
- `TreeSelect` gains `selectionMode?: 'cascade' | 'independent'` (default `'cascade'`, existing behavior unchanged), `isNodeSelectable?: (node) => boolean` (hides checkbox / blocks activate for folders), and `getMissingNodeLabel?: (id) => string` (chips for unresolvable ids instead of dropping them).

### 4. RJSF theme: object custom widgets

- New `ObjectFieldWithCustomWidget` in `ui/form/json-form/theme/fields/` — when `isCustomWidget(uiSchema)` (from `@rjsf/utils`), render the resolved widget with the whole object value, mirroring `ArrayAsCustomWidget`; otherwise delegate to the stock `ObjectField`. Register as `ObjectField` in `generateFields()` (`ui/form/json-form/theme/fields.tsx:17`). Also un-breaks object-valued **consumer** custom controls.
- Verify `buildFieldUiSchema` (`ui/form/json-form/json-schema.ts:240-250`) emits the `control` → `CustomControlWidget` mapping for object- and array-typed schemas (it's meta-driven, expected to work; add a test).

### 5. Wiring built-in + consumer controls into the editor forms

- `app/workspace-config.tsx`: add `customControls?: <map type accepted by CustomControlProvider>` to `WorkspaceConfigValue`; add a non-throwing `useOptionalWorkspaceConfig()` (stories/forms without the provider). Thread the prop through `Main` (`app/main.tsx`).
- Mount `CustomControlProvider` with `{ ...workspaceConfig?.customControls, ...builtinControls }` inside `ComponentPropsForm` (`editor/sidebar/component-props-form/component-props-form.tsx:158-178`, wrapping the existing `ExternalDataProvider`/`YjsFormProvider`/`JsonForm` stack) and `DocumentMetaForm` (`editor/sidebar/document-meta-form/document-meta-form.tsx`). Note in docs: links in **metadata** schemas keep snapshot semantics even after the follow-up (re-resolution covers content only).

### 6. i18n

New strings (placeholder defaults "Select a document…" / "Select documents…", "(missing)" label): add `fields` to the `intl:extract` glob in `packages/core/package.json:53`, run `pnpm intl:extract`, hand-add German to `lang/de.json`, run `pnpm intl:compile`.

### 7. Dogfood usage

Add a `link()` (single) and `link({ multiple: true })` field to an example component schema in `packages/next-integration/src/lib/cms/schemas/` (e.g. Promo/CTA) and `packages/example`, rendering `linkHref(value)` as an anchor — proves the end-to-end flow and gives the docs a live example.

### 8. Docs

- `packages/docs/content/docs/fields/link.mdx` (+ nav meta), documenting: API, value shape, multiselect, snapshot-staleness limitation, `linkHref`.
- Update `packages/docs/content/docs/fields/custom.mdx`: consumer `customControls` now reach the inspector via `Main`/workspace config.

## Tests

- **Type tests** `src/fields/__tests__/link.spec.ts` mirroring `schema/custom-field.spec.ts` (assertType + `@ts-expect-error`): builder⇄control value compatibility locked via `createCustomField<typeof builtinControls>()`; invalid option combos fail to compile.
- **Unit**: `useTreeIndependentSelection` spec (sibling of `ui/tree/__tests__/use-tree-check-selection.spec.ts`); rowId⇄documentId mapping + missing-id handling for the control helpers; `isLinkValue`/`linkHref`.
- **Stories** (+ play tests where valuable):
  - TreeSelect `selectionMode: 'independent'` + `isNodeSelectable` + missing chips (extend `tree-select.stories.tsx` with `createStaticDataSource`).
  - Object-valued custom widget through the new `ObjectField` override (extend `json-form-custom-controls.stories.tsx`).
  - LinkControl single/multi with a story-local `ApolloProvider` + msw mock of `FetchSubtree` (codegen'd mock; NOT the ws-spinning `#app/apollo` provider).
  - One Yjs end-to-end story covering the two flagged risks: array-of-link-objects `$list` round-trip through `useYjsFormBinding`, and RJSF multi-value field id → `rjsfIdToPath` mapping.
- Gates: `pnpm qa`, `pnpm test`, `pnpm fallow-audit` (Storybook-tested new components may need hand-added `finding_counts` baseline entries — don't full-regen).

## Verification (end-to-end)

1. `pnpm dev` (example or next-integration app), open the editor, add the dogfood component: pick a document (single) → inspector shows the selection; check the Yjs value via the props form snapshot is `{ $link: true, id, slugPath }`.
2. Multi: select several documents across folders → chips render; checking a folder is not possible; reorder/remove works; value is a plain array of link objects.
3. Delete a linked document (move to trash) → control shows the "(missing)" chip, value intact, removable.
4. Publish the page → published route renders the anchor with `/{slugPath}`.
5. Consumer path: pass a custom control via the new `Main` `customControls` prop and use it in a component schema → renders in the inspector.

## Follow-up (explicitly out of scope — file a GitHub issue)

**Link lifecycle B+C1 (~3 days, one PR):** read-time re-resolution of `slugPath` in `ResolveDocumentPlugin.resolveDocumentJson` after `inlineSymbols` (batch `select document_id, slug_path from published_tree where document_id = any($1)`; draft strategy resolves against `document_tree`; mark `broken: true` when unresolvable) + `linkedDocumentIds` GraphQL field + `linkTargetCacheTag(documentId)` page tags + emit those tags from cache-invalidation hydration on move/rename/delete/unpublish/publish of targets. B and C1 only make sense together (pages cache with `cacheLife('max')`; invalidation without rewrite refetches stale JSON, rewrite without invalidation never runs). DB reverse-edge columns (`*_link_refs uuid[]`) deferred until editor UX needs "what links here".
