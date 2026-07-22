# Inline editor: creation-cost cuts + awareness/store quick wins (perf phase 1)

## Context

A Chrome trace of a document switch (2026-07-22, dev build, `Trace-20260722T122347.json`) plus a source-level audit of the installed tiptap/yjs stack identified where the inline-editor architecture (`ReadonlyTiptapView`) burns time at scale (~590 live editor instances = ~295 non-empty richtext fields × 2 canvas iframes). This plan covers **recommendation 3 (cut editor creation cost)** and **recommendation 4 (small verified wins)** from that analysis, plus wiring the real session user into collaboration carets (replacing the `FIXME` placeholder).

Explicitly **out of scope** (follow-up plans): the destroy-before-unmount teardown fix (the 2.2s switch freeze — this plan does not touch it), and the static-until-activated rendering architecture. A tiptap upgrade to ≥3.28 (mount-side node-view portal batching, static-renderer parity fixes) is an optional follow-up, not required here.

Headline mechanisms addressed, one line each (verified against installed dists — @tiptap/* 3.22.5, @tiptap/y-tiptap 3.0.3, prosemirror-view 1.41.4, @hocuspocus/provider 4.4.0, y-protocols 1.0.7):

- Every editor creation renders its content **twice**: `ySyncPlugin` gets no `mapping`, so `ProsemirrorBinding._forceRerender()` converts the whole Y fragment and dispatches a doc-sized `tr.replace` on top of the initial empty render (`@tiptap/y-tiptap` view init; `Collaboration.configure` forwards `ySyncOptions` verbatim — a typed, first-class passthrough) — §1.
- Readonly canvas editors carry ~80 ProseMirror plugins each: 12 input-rule + 8 paste-rule plugins (16 window `dragstart`/`dragend` listeners) that can never fire on `contenteditable=false`, a per-editor `Y.UndoManager` with an `afterTransaction` handler on the shared room doc (plus a never-removed `doc.on('destroy')` closure), link click/autolink/paste handlers, dropcursor/gapcursor/trailingNode/listKeymap — §2.
- Every editor mount writes `awareness.setLocalStateField('user', …)` (`scoped-collaboration-caret.ts` `addProseMirrorPlugins`): with `flushDelay` unset each write sends an immediate websocket AwarenessMessage → up to N redundant messages per document load; the value is also the hardcoded `'Anonymous'` FIXME — §3.
- `setLastPointerPosition` runs a zustand `set` on **every window pointermove/dragover**, notifying all subscribers (2 selector evaluations per mounted editor per event), while the value is only ever read imperatively via `getState()` — §4.
- tiptap's per-editor `injectCSS` style handling does a parent-document `querySelectorAll('.tiptap')` per destroyed editor that can never match (editor DOM lives in iframes), removes the shared style tag, and the head-sync MutationObserver replays that churn into both iframe heads — §5.

Line anchors below were drafted against current `develop`; **anchor edits by symbol name, not by the quoted lines**.

## Code style

Per the repo Comments Policy (`.claude/CLAUDE.md`): no banner comments, no descriptive comments in the implementation. Code sketches in this plan are final in that respect — do not add explanatory comments when transcribing them. JSDoc only where it feeds Storybook docs.

## PR plan and ordering

- **PR A — §4 pointer-position ref** (independent, land any time): `editor/store.ts`, `editor/event-layer/editor-event-layer.tsx`, `editor/canvas-context-menu.tsx`, `editor/event-layer/use-overlay-recalculation.ts`, new `editor/pointer-position.ts`.
- **PR B — §5 injectCSS** (independent): both `useEditor` call sites + `tiptap/editor-reset.module.css`.
- **PR C — §3 awareness user** (independent of A/B; land **before** D/E — it edits `use-tiptap-extensions.ts` which D/E also touch): `scoped-collaboration-caret.ts`, `use-tiptap-extensions.ts`, new `sync/awareness-user.ts` + bridge in `sync/document-room.tsx`, `app/routes/editor/document-room-boundary.tsx`, `tiptap/extensions/collaboration-caret.ts`.
- **PR D — §1 prebuilt doc + mapping** (after C): new `tiptap/extensions/prebuilt-fragment-doc.ts`, `use-tiptap-extensions.ts`.
- **PR E — §2 readonly/editing profiles** (after D — builds on the mapping plumbing and touches the same files): `tiptap/extensions/extensions.ts`, `use-tiptap-extensions.ts`, new `tiptap/extensions/readonly-sync.ts`, `cms/renderer/readonly-tiptap-view.tsx`, `cms/renderer/use-editing-activation.ts`. Largest behavioral surface (activation now recreates the editor); run the full inline-richtext iframe test suite here and expect to update it.

Run `pnpm qa` + `pnpm test` per PR; `pnpm fallow-audit` on PRs A and E (deleted store field / reshaped hook APIs must not orphan anything). After E lands, re-record the document-switch trace to quantify the creation-side win (the teardown freeze will remain until the follow-up plan).

---

## §1 Prebuilt PM doc + per-editor `mapping` (skip `_forceRerender`)

**Mechanism.** `Collaboration.configure({ fragment })` builds `ySyncPlugin(fragment, { onFirstRender })` with no `mapping`; the plugin's view init then runs `binding._forceRerender()` — full Y→PM conversion of the fragment plus a full-document `tr.replace(0, size)` dispatched into a view that just rendered the (empty) initial `content`. `@tiptap/extension-collaboration` 3.22.5 forwards `ySyncOptions` verbatim (`{...this.options.ySyncOptions, onFirstRender}` in `addProseMirrorPlugins`), and `@tiptap/y-tiptap` exports `initProseMirrorDoc(yXmlFragment, schema)` returning `{ doc, mapping }`. When `mapping` is provided, `_forceRerender` is skipped entirely. The conversion cost itself moves (it still happens once, in `initProseMirrorDoc`); what disappears is the doc-sized replace transaction, its plugin-state application across ~80 plugins, and the second full DOM render — per editor.

**Hard constraints (verified):**
- The doc + mapping must be built with the editor's **own** `Schema` instance (`EditorState`'s schema is `doc.type.schema`); a schema from `getSchema(extensions)` is a different instance and produces `ReplaceError`s. The workable hook: the Editor constructor runs `createSchema` → emits `beforeCreate` → **then** `createDoc` reads `options.content` — so an extension's `onBeforeCreate` can build the doc with `this.editor.schema` and assign `editor.options.content` before it is consumed. Everything happens synchronously inside `new Editor()`, so there is no staleness window between conversion and observer registration.
- The mapping `Map` must be **per editor instance** — it is a live mutable cache the binding writes to (`_typeChanged`, `_prosemirrorChanged`, `_forceRerender`); sharing across the two iframes' editors on the same fragment is unsafe.
- `initProseMirrorDoc` returns its own `Map`; copy its entries into the `Map` instance that was handed to `Collaboration.configure` (the plugin captures that instance at `createView`, which runs after `beforeCreate`).
- Editor `content` accepts a PM `Node` at runtime (`createNodeFromContent` passes it through) but the public `Content` type doesn't — one cast, confined to the new extension.

**Changes.**

New `packages/core/src/tiptap/extensions/prebuilt-fragment-doc.ts`:

```ts
import type { Content } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import type * as Y from 'yjs'

import { Extension } from '@tiptap/core'
import { initProseMirrorDoc } from '@tiptap/y-tiptap'

export type FragmentMapping = Map<Y.AbstractType<unknown>, Node>

interface PrebuiltFragmentDocOptions {
  fragment: Y.XmlFragment
  mapping: FragmentMapping
}

export const PrebuiltFragmentDoc = Extension.create<PrebuiltFragmentDocOptions>({
  name: 'prebuiltFragmentDoc',

  onBeforeCreate() {
    const { fragment, mapping } = this.options
    const { doc, mapping: built } = initProseMirrorDoc(fragment, this.editor.schema)
    for (const [key, node] of built) mapping.set(key, node)
    this.editor.options.content = doc as unknown as Content
  },
})
```

(Exact generic parameters of `ProsemirrorMapping` to be taken from `@tiptap/y-tiptap`'s exported type if it exposes one — prefer importing their type over declaring `FragmentMapping` locally.)

`use-tiptap-extensions.ts` — inside the existing `useMemo`, replace the fragment branch:

```ts
if (!fragment) return exts
const mapping: FragmentMapping = new Map()
exts.push(PrebuiltFragmentDoc.configure({ fragment, mapping }))
exts.push(Collaboration.configure({ fragment, ySyncOptions: { mapping } }))
```

This applies to both canvas editors and the sidebar field's collaborative mode (same hook). The sidebar's standalone mode passes `content` from `formData` and no `fragment` — no interaction (the extension is only added with a fragment, and collaborative mode passes `content: undefined` today).

**Risks / notes.**
- If the mapping stays empty but is passed, `_forceRerender` is still skipped and the editor renders only `content` — the `onBeforeCreate` population must stay in the same extension that owns the Map so the invariant can't be split.
- `Collaboration`'s `onCreate` warning only concerns duplicate undo extensions; `content` + Collaboration is fine (that is exactly what `onFirstRender`-era flows do).

**Verification.**
- New spec `tiptap/extensions/prebuilt-fragment-doc.spec.ts`: build a `Y.Doc` + `XmlFragment` with a few paragraphs, create an editor (happy-dom) with the §1 wiring, assert (a) `editor.getJSON()` equals the fragment content, (b) **zero transactions** were dispatched during creation (`editor.on('transaction')` counter attached via an extension registered before Collaboration), (c) a follow-up remote-style fragment edit still syncs into the editor (observers intact).
- Existing canvas richtext stories + the inline-richtext iframe editing tests must pass unchanged.

---

## §2 Editor profiles: slim readonly, full on activation

**Mechanism.** Inactive canvas editors can never receive typing (activation is parent-window hit-test driven; the wrapper has no `pointer-events`; content changes arrive only via ySync). Yet each carries: 12 input-rule plugins + 8 paste-rule plugins (dead on `contenteditable=false`, but each paste-rule plugin holds 2 live window listeners and every plugin's `state.apply` runs on every remote transaction), a `Y.UndoManager` on the shared doc (`afterTransaction` handler per transaction per editor + a `doc.on('destroy')` closure that `UndoManager.destroy` never removes), link autolink/paste handlers, dropcursor, gapcursor, listKeymap, trailingNode, placeholder. Undo and input rules **are** needed while a field is actively edited — so inactive and active editors get different extension profiles, and activation recreates the editor (which `useEditor`'s `[extensions]` deps already do synchronously on identity change). With §1 in place a recreate is a single render of one field — cheap.

Known floor (verified): tiptap pushes one `keymap()` plugin per extension unconditionally, and ~22 schema-bearing extensions must remain, so the readonly profile lands around ~45 plugins, not 15. `Link` and `Underline` extensions must stay (schema marks) — only their handler options are disabled. Core-extension trimming via `enableCoreExtensions` is deliberately **not** done here (load-bearing, marginal residual cost).

**Changes.**

`tiptap/extensions/extensions.ts` — add a profile knob to `BuildExtensionsOptions`:

```ts
interaction?: 'readonly' | 'editing'
```

Default `'editing'` (sidebar and all existing callers unchanged). In `buildStarterKitOptions`, when `interaction === 'readonly'`:

```ts
dropcursor: false,
gapcursor: false,
trailingNode: false,
link: { openOnClick: false, autolink: false, linkOnPaste: false },
```

and force `listKeymap: false` (keep `bulletList`/`orderedList`/`listItem` feature-gating untouched — schema parity between the two profiles was verified: keymaps/rules/placeholder/dropcursor/gapcursor/trailingNode contribute no schema).

New `tiptap/extensions/readonly-sync.ts` — ySync without yUndo (Collaboration always bundles `yUndoPlugin`; its only other content is the undo-restore shim and the optional content-check filter, so bypassing it for readonly loses nothing):

```ts
import { Extension } from '@tiptap/core'
import { ySyncPlugin } from '@tiptap/y-tiptap'

interface ReadonlySyncOptions {
  fragment: Y.XmlFragment
  mapping: FragmentMapping
}

export const ReadonlySync = Extension.create<ReadonlySyncOptions>({
  name: 'readonlySync',

  addProseMirrorPlugins() {
    const { fragment, mapping } = this.options
    return [ySyncPlugin(fragment, { mapping })]
  },
})
```

`use-tiptap-extensions.ts` — accept `interaction` and branch the fragment wiring:

```ts
exts.push(PrebuiltFragmentDoc.configure({ fragment, mapping }))
if (interaction === 'readonly') {
  exts.push(ReadonlySync.configure({ fragment, mapping }))
} else {
  exts.push(Collaboration.configure({ fragment, ySyncOptions: { mapping } }))
}
```

Skip `createPlaceholderExtension` in readonly (its decorations only ever show for the focused/editable editor). Keep `ScopedCollaborationCaret` in **both** profiles — remote carets stay visible in inactive fields (current multiplayer UX preserved). `interaction` joins the `useMemo` deps.

`cms/renderer/readonly-tiptap-view.tsx` — compute activation state **before** the editor and drive the profile from it (hooks reorder: `useIframeId` + the `useRichTextEditingStore` selector + `isInsideSymbol` move above `useTiptapExtensions`):

```ts
const isActive = editable && isActiveForField
const extensions = useTiptapExtensions({
  nodeClasses,
  singleBlock,
  fragment,
  features,
  assets,
  slashHint,
  interaction: isActive ? 'editing' : 'readonly',
})
const editor = useEditor(
  {
    extensions,
    editable: isActive,
    immediatelyRender: false,
    enableInputRules: isActive,
    enablePasteRules: isActive,
    editorProps: { attributes: editorAttributes },
  },
  [extensions],
)
```

(`enableInputRules`/`enablePasteRules` are creation-time Editor options — verified they skip rule-plugin creation including the window listeners; the recreate on `isActive` flip picks up the current values. Symbols have `editable === false` always, so symbol editors stay permanently slim — correct, they can never activate.)

`cms/renderer/use-editing-activation.ts` — the recreate breaks the current `prevIsActiveRef` edge detection (verified: after the swap, the effect's `wasActive === isActive` early-return silently skips `focus('end')` on the new instance). Track the editor identity alongside:

```ts
const prevRef = useRef<{ editor: Editor; isActive: boolean } | null>(null)

useEffect(() => {
  if (!editor) return
  editor.setEditable(isActive)
  const prev = prevRef.current
  prevRef.current = { editor, isActive }
  if (!prev) return
  const isNewEditor = prev.editor !== editor
  if (isActive && (isNewEditor || !prev.isActive)) {
    queueMicrotask(() => {
      if (!editor.isDestroyed) editor.commands.focus('end')
    })
    return
  }
  if (!isActive && !isNewEditor && prev.isActive) {
    queueMicrotask(() => {
      if (editor.isDestroyed) return
      editor.commands.blur()
      editor.commands.setTextSelection(editor.state.selection.from)
      const sel = editor.view.dom.ownerDocument.getSelection()
      if (sel && sel.anchorNode && editor.view.dom.contains(sel.anchorNode)) {
        sel.removeAllRanges()
      }
    })
  }
}, [editor, isActive])
```

Semantics to preserve from today (see the existing note in the file): a first-mount inactive editor must not blur/steal selection, and a *new* editor instance that is already active (the recreated editing editor) must focus. The intermediate effect run against the just-destroyed old editor is harmless — every command path is `isDestroyed`-guarded, and `setEditable` on a destroyed editor is a no-op. The exact edge conditions above should be finalized against a spec (see verification) rather than trusted from this sketch.

**Risks / notes.**
- Activation/deactivation now destroys + recreates one field's editor: one extra full field render each way. With §1 that is one render, but it is a visible-behavior change — a one-frame content swap is possible on activation. If it flickers in practice, the mitigation is `immediatelyRender: true` for the editing-profile instance (client-only iframe, SSR not a concern).
- The recreated editing editor keeps the same `EditorContent` slot but @tiptap/react keys `PureEditorContent` by editor instance — the old (already destroyed) instance unmounts cheaply (its `componentWillUnmount` is `isDestroyed`-guarded; verified).
- Undo while editing keeps working via stock `Collaboration` (yUndo + Mod-z) in the editing profile; readonly editors never expose undo.
- The inline-richtext iframe tests (dblclick → type → assert Yjs fragment) must now **await the recreated editor** after activation before typing — expect to touch `reference_test_inline_richtext_iframe`-style helpers.
- The bubble menu / slash menu mount only while active and re-register their plugins per editor instance (verified safe); toolbar `useEditorState` selectors attach to the new editor automatically.

**Verification.**
- New spec `tiptap/extensions/profiles.spec.ts`: build both profiles headless; assert (a) identical schema (`Object.keys(schema.nodes/marks)`), (b) readonly plugin count is materially lower than editing (assert a ceiling, e.g. `< 55`, not an exact number), (c) readonly editor has no `Y.UndoManager` side effects (no `afterTransaction` growth on the doc — assert via `doc._observers` size before/after mount or via absence of the yUndo plugin key in `editor.state.plugins`), (d) input rules fire in editing profile and not in readonly.
- Extend the activation story/spec: dblclick a field → editor recreates → caret lands at end → typing `**bold**` triggers the input rule → Escape deactivates → field re-renders slim and remote edits still sync into it.
- Multiplayer smoke via existing collaboration stories: remote caret still renders in an inactive field.

---

## §3 Awareness `user`: write once per provider, with the real session user

**Mechanism.** `ScopedCollaborationCaret.addProseMirrorPlugins` calls `scopedAwareness.setLocalStateField('user', user)` once **per editor instance**, with the hardcoded `{ name: 'Anonymous', color: SESSION_COLOR }` (the FIXME at `use-tiptap-extensions.ts`). y-protocols dedupes deep-equal states for the `change` event, so today this does *not* cause a decoration storm — but every write still bumps the awareness clock and, with `flushDelay` unset, sends an immediate websocket AwarenessMessage: up to N redundant messages per document load. The dedupe safety is also an accident of the constant placeholder — real per-user data with unstable identity would resurrect an O(N²) fan-out. Writing once per provider removes the churn, hardens the invariant, and is the right place to inject the real user. Verified: `createDecorations` renders **remote** clients only (local is filtered), reading `user` from their awareness states — moving the local write is observably identical for caret rendering.

**Changes.**

New `packages/core/src/sync/awareness-user.ts` — the shared vocabulary (moves `SESSION_COLOR` here so `sync` doesn't import a CSS-module-carrying tiptap file; `collaboration-caret.ts` re-imports from here):

```ts
export interface AwarenessUser {
  name: string
  color: string
}

export const SESSION_COLOR = `#${Math.floor(Math.random() * 16777215).toString(16)}`

export const ANONYMOUS_AWARENESS_USER: AwarenessUser = {
  name: 'Anonymous',
  color: SESSION_COLOR,
}
```

`sync/document-room.tsx` — accept an optional `user` prop and add a bridge (sibling to the existing bridges; `sync` already imports from `#app` in `session-expiry-bridge`, but the prop keeps auth out of `sync` entirely):

```tsx
function AwarenessUserBridge({ user }: { user: AwarenessUser }) {
  const provider = useHocuspocusProvider()
  useEffect(() => {
    provider.setAwarenessField('user', user)
  }, [provider, user])
  useHocuspocusEvent('connect', () => {
    provider.setAwarenessField('user', user)
  })
  return null
}

export function DocumentRoom({ id, document, user, children }: Props) {
  return (
    <HocuspocusRoom name={id} document={document}>
      <SubdocSync document={document} roomName={id} />
      <DocumentSyncStatusBridge />
      <SessionExpiryBridge />
      <AwarenessUserBridge user={user ?? ANONYMOUS_AWARENESS_USER} />
      {children}
    </HocuspocusRoom>
  )
}
```

The `connect` re-publish matters: after the provider's `pagehide` handling clears local awareness state, `setLocalStateField` on a null state is a no-op — a strictly-once write would leave the client without a `user` field after reconnect. (`useHocuspocusEvent` is already imported in this file; `provider.setAwarenessField` exists on @hocuspocus/provider 4.4.0.)

`app/routes/editor/document-room-boundary.tsx` — wire the real user:

```tsx
const { data } = useSession()
const user = useMemo(
  () => ({ name: data?.user.name ?? ANONYMOUS_AWARENESS_USER.name, color: SESSION_COLOR }),
  [data?.user.name],
)
```

passed as `<DocumentRoom id={variantId} document={ydoc} user={user}>`. `useSession` comes from `#app/auth/client.jsx` (the app shell already sits under `AuthClientProvider`). Color stays session-random (same user in two tabs gets two colors — current behavior; a stable user-id-derived color is a possible follow-up, matching the existing TODO in `collaboration-caret.ts`).

`tiptap/extensions/scoped-collaboration-caret.ts` — delete the `user` option and the `setLocalStateField('user', …)` line; the `U` generic stays (it types `render`/`selectionRender`, which receive the **remote** user object from awareness states). `use-tiptap-extensions.ts` drops `user` from the `configure` call and loses the FIXME.

**Risks / notes.**
- Every client that opens a room must publish a `user` field — `renderCollabCaret` reads `user.name`/`user.color` from remote states unguarded. The `?? ANONYMOUS_AWARENESS_USER` fallback inside `DocumentRoom` preserves that invariant for every call site (specs, stories, any embed without auth). Do not make the bridge conditional.
- Subdoc providers keep their own private awareness (unused for cursors) — no bridge needed there.
- `flushDelay` on the provider (batching awareness messages) is a possible further win but changes remote-caret latency; deliberately deferred.

**Verification.**
- Extend `sync/document-room.spec.tsx`: after mount, the provider's awareness local state contains `user` with the passed name; after simulated reconnect (`connect` event), the field is present again; without a `user` prop the anonymous fallback is published.
- Grep for remaining `ScopedCollaborationCaret.configure` call sites (stories/specs) and drop their `user` option.
- Multiplayer story: caret label shows the session user's name.

---

## §4 `lastPointerPosition` out of the reactive store

**Mechanism.** `editor-event-layer.tsx` window `pointermove`/`dragover` handlers call `setLastPointerPosition` → `set({ lastPointerPosition })` on `useEditorStore` for **every** pointer event; zustand then evaluates every subscriber's selector (≥2 per mounted `ReadonlyTiptapView`, plus ~26 other call sites). Verified: the value is read **only** imperatively — `canvas-context-menu.tsx` `readMenuTarget()` via `getState()`, and `use-overlay-recalculation.ts` via `getState()`. No reactive selector consumes it.

**Changes.**

New `packages/core/src/editor/pointer-position.ts`:

```ts
export interface PointerPosition {
  x: number
  y: number
}

let lastPointerPosition: PointerPosition | null = null

export function setLastPointerPosition(position: PointerPosition) {
  lastPointerPosition = position
}

export function getLastPointerPosition() {
  return lastPointerPosition
}
```

- `editor/store.ts`: remove the `lastPointerPosition` state field, its initializer, and the `setLastPointerPosition` action.
- `editor-event-layer.tsx`: import the module setter instead of the store action.
- `canvas-context-menu.tsx`: `readMenuTarget()` reads `getLastPointerPosition()`; the `ContextMenuTarget` type switches its field to `PointerPosition`.
- `use-overlay-recalculation.ts`: read `getLastPointerPosition()` next to the remaining `getState()` read of `hoveredNodeId`.

**Verification.** Existing context-menu and hover/overlay stories cover both readers (right-click selects the node under the cursor; transform-end hover recalculation). Update `store.spec.ts` if it asserts the removed field. `pnpm fallow-audit` (removed store field must not leave dead selectors).

---

## §5 `injectCSS: false` + port the missing rules

**Mechanism.** Each `Editor` runs `injectCSS()` at `createView` (querySelector for the shared `style[data-tiptap-style]` tag) and on destroy checks `document.querySelectorAll('.tiptap')` in the **parent** document — which can never see editor DOM living in iframe documents, so the last parent-side check removes the shared tag and the iframe head-sync (`frame/sync.ts`) replays remove/re-add churn into every iframe head. `injectCSS: false` short-circuits both paths (`this.css` stays null). The repo already ships most of the injected rules in `tiptap/editor-reset.module.css` via the `.editor` class applied through `editorProps.attributes` at both creation sites.

**Changes.**

- Add `injectCSS: false` to both `useEditor` option objects: `cms/renderer/readonly-tiptap-view.tsx` and the sidebar's `editorConfigFor` in `ui/form/json-form/theme/fields/richtext-field/use-field-setup.ts`. (Grep for further `useEditor(`/`new Editor(` sites — stories included — and set it wherever the `.editor` reset class is applied.)
- Port the rules that tiptap injects and `editor-reset.module.css` does not yet cover (verified diff against the injected style string in @tiptap/core 3.22.5), inside the existing `@layer blocks.components` block and following the file's `[class~='…']` matcher convention:

```css
.editor [contenteditable='false'] {
  white-space: normal;
}

.editor [contenteditable='false'] [contenteditable='true'] {
  white-space: pre-wrap;
}

.editor[class~='ProseMirror-hideselection'] *::-moz-selection {
  background: transparent;
}

.editor [class~='ProseMirror-gapcursor'] {
  display: none;
  pointer-events: none;
  position: absolute;
  margin: 0;
}

.editor [class~='ProseMirror-gapcursor']::after {
  content: '';
  display: block;
  position: absolute;
  top: -2px;
  width: 20px;
  border-top: 1px solid black;
  animation: cursorBlink 1.1s steps(2, start) infinite;
}

@keyframes cursorBlink {
  to {
    visibility: hidden;
  }
}

.editor[class~='ProseMirror-focused'] [class~='ProseMirror-gapcursor'] {
  display: block;
}
```

and extend the existing separator rule with the two missing declarations:

```css
.editor img[class~='ProseMirror-separator'] {
  width: 0 !important;
  height: 0 !important;
}
```

Already covered (no action): `position: relative`, `word-wrap`, `white-space: break-spaces` (supersedes the injected `pre-wrap` + fallback), ligature settings, `pre` whitespace, `::selection`/`caret-color` under hideselection. Note the gapcursor rules matter for the **editing** profile only after §2 (readonly drops the Gapcursor extension), but the sidebar editor keeps it regardless.

**Verification.** Storybook visual pass over richtext stories (gap cursor: click below a trailing image/hr in the sidebar editor and on an activated canvas field; caret blink visible). Confirm via devtools that no `style[data-tiptap-style]` tag appears in parent or iframe heads and that destroying editors no longer mutates `<head>`.

---

## After landing

Re-record the document-switch + document-load trace on a large document and compare against `Trace-20260722T122347.json`: expected wins are on the **creation** side (one content render instead of two per editor, ~half the plugin instantiations for readonly instances, no per-mount awareness messages, no per-pointermove store fan-out). The 2.2s teardown freeze is untouched by design — that is the next plan (destroy-before-unmount), followed by the static-until-activated architecture decision.
