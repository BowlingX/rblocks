# Build the Adonis Hotels site: an MCP end-to-end exercise

You are connected to rblocks CMS over MCP. Build a small hotel website with it,
following the phases below in order. The point is not the website; it is to
exercise every tool the server exposes and report honestly on what worked.

## Rules

1. **Discover, never guess.** Call `list_components`, `describe_component`,
   `list_document_types` and `describe_asset_metadata` before authoring against
   them. Never invent a node id, asset id or row id: read it back from the tool
   that created it, or from `get_document` / `find_assets` / `manage_tree`.
2. **Copy the `example` documents.** Richtext props are ProseMirror JSON and node
   names do not follow HTML tag names. `describe_component` reports a copyable
   `example` per richtext field, and beside it the `linkKinds`, `assetKinds`,
   `headingLevels` and `singleBlock` that field accepts. Use them.
3. **Report failures, do not route around them.** If a tool refuses, record the
   exact message in your final report and continue with the next step. Do not
   retry a different way to make the run look clean; a refusal is a result. The
   one exception is a refusal the prompt tells you to expect.
4. **Do not publish.** These tools cannot publish and you should not try.
5. Keep a running note of every id you create; the final phase needs them.

## The site

| Page                  | Slug                    | Contents                                                            |
| --------------------- | ----------------------- | ------------------------------------------------------------------- |
| Home                  | `home`                  | header symbol, slider of the three hotels, trust badges, intro text |
| Adonis Blue           | `adonis-blue`           | header symbol, hero, text, gallery slider                           |
| Adonis Caldera Suites | `adonis-caldera-suites` | header symbol, hero, text                                           |
| Adonis Riviera        | `adonis-riviera`        | header symbol, hero, text                                           |
| About                 | `about`                 | header symbol, text                                                 |
| Imprint               | `imprint`               | header symbol, text                                                 |
| Privacy               | `privacy`               | header symbol, text                                                 |

Folders group them in the editor tree: `Hotels` and `Legal`. Note that in the
page tree folders are URL-transparent: they take a `name` but **no slug**, and a
page inside `Hotels` still has a single-segment slug. Phase 8 asks you to
confirm that. Folders in the symbol, template and asset trees do take a slug.

Every page carries the same header symbol, and its navigation links to the other
pages. That is what makes this a site rather than seven unrelated documents.

The `header` component caps `navItems` at six, so the primary navigation is
Home, the three hotels, About and Imprint. Privacy is reached from a link inside
the Imprint page's body instead; legal pages commonly sit outside the main nav,
so this is the content model working, not a limitation to route around.

---

## Phase 0: Survey

Call `list_components`, `list_document_types` and `describe_asset_metadata`.
Then `describe_component` for **every** component type in one call.

Record: the component types, their slots, which props are richtext, which are
asset or link references, and the custom asset metadata fields this project
defines.

Record separately, from the `richText` entries: which fields report `linkKinds`
and which kinds each offers, which report `assetKinds`, and whether any reports
`imageEdit: false`. Exactly one field should offer the `asset` link kind, and it
should be the same field that enables assets. Say which one, and say so if the
two do not line up. Phase 5 writes against this list, so an empty `linkKinds`
anywhere is worth noting now rather than discovering as a refusal later.

Also call `find_documents` with a broad query and `find_assets` with no
arguments, to see what already exists. Do the same with `manage_tree`
`action: "list"` on all four trees: search does not return folders, and it
does not span the symbol and template trees unless you ask it to by `kind`.

**Write down that baseline in full: every row id, name and `createdAt` you
find.** It is what Phase 9 must leave untouched, and it is the only way to tell
content that was already here from content you made. If the instance is not
empty, keep your new slugs distinct from what is there and say so.

## Phase 1: Asset library

Create this folder structure with `manage_tree` (`tree: "asset"`):

```
Hotels/
  Adonis Blue/
  Caldera/
  Riviera/
Legal/
Video/
```

Create `Hotels` first, then the three children inside it: you need the parent's
`nodeId`, which `create_folder` returns.

Then upload with `upload_asset`, using **`sourceUrl` mode** (the server fetches
the bytes). Put each in the folder named:

| Folder      | URL                                                                          |
| ----------- | ---------------------------------------------------------------------------- |
| Adonis Blue | `https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1600&fm=jpg` |
| Adonis Blue | `https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?w=1600&fm=jpg` |
| Caldera     | `https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=1600&fm=jpg` |
| Caldera     | `https://images.unsplash.com/photo-1582719508461-905c673771fd?w=1600&fm=jpg` |
| Riviera     | `https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=1600&fm=jpg`    |
| Riviera     | `https://images.unsplash.com/photo-1590490360182-c33d57733427?w=1600&fm=jpg` |
| (root)      | `https://images.unsplash.com/photo-1445019980597-93fa8acb246c?w=1600&fm=jpg` |

Give each a sensible `filename` and `name`. These URLs returned `200` when this
prompt was written; if one now fails, record the failure and carry on with the
rest rather than swapping in a different image.

**Wait for `ready`.** An asset cannot be referenced until then. If
`upload_asset` returns while still processing, call `finish_asset_upload` until
it settles, and note how many calls it took.

### The video, uploaded the other way

Unsplash hosts no video, so this one comes from elsewhere. Upload it with
**presigned mode**: call `upload_asset` with no `sourceUrl`, giving
`contentType: "video/mp4"` and the exact `sizeBytes`:

- `https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4`
  (991017 bytes).

You will get back a `url`, a `method` and `headers`. PUT the bytes there yourself
with exactly those headers, then call `finish_asset_upload`. Put it in `Video/`.

**If you cannot perform an arbitrary binary HTTP PUT, stop and say so.** That is
a real and expected outcome for some clients, and it is exactly what the two
upload modes exist to distinguish. Record it as _skipped: client cannot PUT_,
not as a failure, and move on.

### Metadata

With `update_asset`, on at least three assets:

- set `altText`,
- add tags (`hotel`, plus one specific to the property),
- set the custom metadata field `describe_asset_metadata` reported, with a
  plausible photographer credit,
- rename one asset's display name via the same tool.

Then, on one asset that already has tags, set **only** `altText` and read the
asset back with `find_assets`. **Assert the tags survived.** The underlying
mutation replaces every column, so this is the check that matters.

## Phase 2: The shared header symbol

Create a symbol named `Site Header`, slug `site-header`, with `create_document`
(`kind: "symbol"`).

Add a `header` component to it. Read `describe_component` first: it arrives with
seeded default content, so decide deliberately whether to keep, replace or
suppress that with `seedDefaultSlots`.

Set the brand to `ADONIS` / `HOTELS · GREECE`, and give it the six navigation
items named above. Leave the link targets empty for now; the pages do not exist
yet. Phase 5 comes back to fill them in.

## Phase 3: A template

Create a template named `Hotel Landing`, slug `hotel-landing`
(`create_document`, `kind: "template"`), and give it a `hero` plus a `textBlock`
with placeholder copy, so it is a usable starting point for a property page.

Pass it a `type` from `list_document_types`; Phase 4 asserts that a page built
from this template inherits it. Record the type you set.

Record the template's row id; Phase 4 builds a page from it.

## Phase 4: The pages

Create all seven pages from the table above with `create_document`
(`kind: "page"`, `type: "page"`), **except** Adonis Caldera Suites, which you
create with `fromTemplate` set to the template row id from Phase 3, and no
`type` (it should inherit the template's). `get_document` it straight away and
**assert it already carries the template's hero and text**, rather than being
empty. Report what came through.

For each page, then use `edit_document` to:

- add the header symbol with an `add_symbol_ref` op,
- add the components the table lists,
- fill the richtext with real hotel copy, not lorem ipsum,
- reference the images you uploaded on the hero and slider components: write an
  asset prop as the **bare id**,
- set page metadata with `set_document_meta` on **every** page, not just one.
  Use the field names `list_document_types` actually reports; the Open Graph
  image field is not called `ogImage`. That field takes the asset id like any
  asset prop (optionally `{ "id": …, "alt": … }`); the server builds the stored
  object from the library row. Then `get_document` one page and confirm
  `metadata` came back holding what you wrote, the image as a resolved
  `$asset` marker; it reads `null` until something writes it, so an unset page
  and a failed write look alike until you check.

Use `ref` aliases so a component and its slot children go in one batch where the
tool allows it.

Two things worth doing deliberately:

- **On the home page's slider**, the `slides` slot only accepts `hero` children.
  A hero arrives with its own default copy (price, CTAs, eyebrow), so set
  _every_ prop you want the gallery to show rather than only `image` and
  `title`, or the defaults will show through.
- **In the Imprint page's body**, embed one uploaded image as a richtext `asset`
  block. That is a different write shape from a component prop: the node names
  `attrs.id` alone, and `kind` is filled from the library row. Beside the id set
  `alt` for this placement, and read the block back to confirm the kind came
  with it. Then try the same image as a plain `image` node instead and **expect
  a refusal** explaining why the asset library is the way in; record the
  message.

Links inside richtext are Phase 5's business, not this one. Write the copy here
without them.

## Phase 5: Wire the links

Two different mechanisms share the word "link". This phase uses both, and the
point is that they are not interchangeable.

### Link props

Now that the pages exist, go back to the `Site Header` symbol and set all six
navigation items' links to the right pages, plus the brand's home link and the
CTA (point the CTA at Adonis Blue). A link prop takes the page's **row id** as a
bare string; `describe_component` lists the paths that take one under
`references`, and `edit_document` builds the stored reference from the row.

Each nav item's label sits beside its link, and that label is richtext which
_also_ accepts a link mark. Do not put one there. The destination belongs in the
`link` prop; a mark inside the label is a second, competing href on the same
navigation item. Note in your report that you could have written one and chose
not to.

### Link marks

A link inside richtext is a `link` **mark** on a text node, never a node of its
own and never a prop. Every kind carries `kind` plus that kind's own target, and
may also carry `target` (`_self` or `_blank`), `query` and `anchor`.

Write these, using the row ids and asset ids you already hold:

**In the Imprint page's body:**

- link the words "privacy policy" to the Privacy page with a `document` link:
  `{"kind": "document", "document": "<Privacy page rowId>"}`. Same row id a link
  prop takes.
- link the concierge address with an `external` link to a `mailto:` target.

**In the About page's body:**

- an `external` link to `https://www.discovergreece.com/` that opens in a new
  tab and carries both extras: `"target": "_blank"`,
  `"query": "utm_source=adonis"`, `"anchor": "islands"`.
- an `external` link whose href is the **root-relative path** `/adonis-blue`.
  A leading `/` is allowed on purpose, so a page can link a route that is not a
  CMS document. A protocol-relative `//host` is not; you need not try it.
- an `asset` link to one of the uploaded images, with `"download": true`. The
  target is the bare asset id in `asset.id`, exactly as an asset prop takes one;
  `$asset` and `kind` are filled from the library row, so do not write them.
  Only a field that enables assets offers this kind, so check Phase 0's list and
  write it in a field that does.

Then `get_document` both pages and check what actually came back:

- a `document` link reads back **resolved**: `document` is no longer the row id
  you wrote but `{"$link": true, "id": "<documentId>", "slugPath": "<slug>"}`.
  Record both ids and keep the `documentId`; the third refusal below needs it.
- `target`, `query` and `anchor` survived verbatim.
- the kinds a mark does not use come back as explicit nulls rather than being
  absent.

### Four refusals to trigger

Each is its own call, since a refused batch changes nothing and would hide the
ones after it.

1. An `asset` link mark on the **hero's** `subtitle`, a field whose `linkKinds`
   does not offer `asset`.
2. An `external` link whose href is the bare domain `adonis-hotels.gr`, with no
   scheme.
3. A `document` link written with the **documentId** you just read out of a
   resolved `$link`, instead of the row id. This is the mistake an agent makes
   after reading a document back, so the message matters more than most.
4. If Phase 0 found a richtext field whose `richText` entry reports no
   `linkKinds` at all, put any link mark in it and record the refusal. If every
   field in this project offers links, say so and skip this one; it is a
   finding about the schema, not a failure.

Record the exact wording of each, and say whether it told you what to write
instead.

### The symbol, and reading it two ways

`get_document` one hotel page and confirm the symbol reference is present. Note
whether the symbol's content appears inline. It should not: a `$symbol-ref`
marks the placement and the content lives in the symbol's own document.

Then read the **same page** with `assembled: true` and confirm the header's
navigation _does_ appear there, expanded in place, with the link props you just
set. Note the two other differences that read has: it reports no `metadata`, and
its node ids are not the ones `edit_document` addresses.

Finally read the symbol itself: `get_document` its row id with
`kind: "symbol"`. A row id means nothing without the tree it came from, so the
default (pages) will not find it. Confirm the six nav items and their links are
there, and that these ids _are_ the editable ones. Then try the same row id
**without** `kind` and record what comes back.

## Phase 6: Exercise the remaining edit ops

On the Adonis Blue page, in as few batches as you can manage:

- `set_node_name`: name two or three nodes something a human would look for.
- `duplicate`: duplicate a text block.
- `move`: reorder it.
- `delete`: remove the duplicate again.
- `edit_richtext`: change **one block** of an existing richtext field, passing
  `expect` so a stale read refuses. Confirm the other blocks were untouched.
  Give one of the replacement blocks a link mark, so a link is proven to survive
  a per-block edit as well as a whole-field write.
- `set_props`: change a non-richtext prop (a padding, say).

Then `get_document` and confirm: the node names you set are reported back, and
the richtext edit changed only the block you addressed.

Finally, prove the guard actually guards. Call `edit_richtext` again on the block
you just rewrote, passing the **old** `expect` text, the one that was true
before your edit. **Expect a refusal**, record it, and `get_document` to confirm
the block still holds what your successful edit put there.

Do the same for props. `get_document_nodes` one block and one slot id plus an id
that does not exist: the block should come back with a `revision`, the slot
without one, and the unknown id under `missing`. `set_props` the block with that
`revision` and note the new one under `revisions`. Then `set_props` it again
with the **first** `revision`. **Expect a refusal**, and read the node to
confirm nothing changed.

If the block holds a list, read it, send the list back with its items reordered
and their `__id`s kept, and confirm each item kept its `__id`. Then send the
same list with every `__id` removed: the edit should apply and report the
replaced list under `notes`.

Guard the metadata the same way: `set_document_meta` with the
`metadataRevision` `get_document` reports, note the next one in the result, then
repeat the write with the **first** one. **Expect a refusal**.

## Phase 7: Variants

On the **home** page:

1. `get_document` and note the `variantId` and `isBaseline` it reports.
2. `create_variant` named `Summer 2026`, giving it a `startAt` at creation.
3. `get_document` again; it should now report a `variants` array. Note which is
   the baseline.
4. `edit_document` against the **new variant id**, changing the intro text to
   something summer-specific containing the distinctive word `heatwave`.
5. `get_document` **without** a `variant`: assert the baseline text is
   unchanged. This is the important one: the edit must not have leaked.
6. `get_document` **with** the variant id: assert the summer text is there.
7. `find_documents` for `heatwave`: assert the home page comes back. Search
   spans every variant, so a hit can be text only a non-default variant carries.
8. Call `edit_document` with a `variant` id belonging to a **different**
   document. **Expect a refusal** naming the document's real variants. Record the
   message.
9. `update_variant` on `Summer 2026`: rename it to `Summer 2026 · Heatwave` and
   set an `endAt`. `get_document` and confirm the new name and window are
   reported back against the same variant id.
10. `update_variant` again, passing `null` for `endAt`. Confirm the bound is
    cleared while the name and `startAt` you set are untouched; omitted fields
    keep their value, which is the whole point of the tool.

## Phase 8: Restructure the page tree

- `manage_tree` (`tree: "page"`, `action: "list"`): note that this is the only
  way to discover folder ids, since search does not return folders.
- Create folders `Hotels` and `Legal`. Page-tree folders take a `name` and no
  `slug`. Try passing a `slug` to one of them as well and **expect a refusal**
  explaining why; record the message.
- Move the three hotel pages into `Hotels`, and Imprint and Privacy into `Legal`.
- `get_document` one moved hotel page and **assert its `slugPath` is still a
  single segment**; page-tree folders are URL-transparent. Record what you see.
- Rename the `Legal` folder's display name.
- `rename_slug` the About page to `about-us`. Note the warning the tool returns
  about the live URL.
- Try `rename_slug` on a **folder**. **Expect a refusal**; folders carry no
  slug. Record the message.
- Reorder: move the Riviera page to sit before Adonis Blue using `before`.
- `manage_tree` `action: "list"` again and confirm the structure and ordering.

## Phase 9: Deletion guard, then clean up

First, prove the guard:

- `manage_tree` `action: "delete"` on the `Hotels` folder **without** `confirm`.
  Assert nothing was deleted and that it reported how many nodes would go and
  which slug paths are affected. Record those numbers.

Then remove everything this run created (pages, folders, symbol, template, and
the asset folders and their assets), passing `confirm: true`. Use
`manage_tree` `action: "list"` on both trees at the end to show they are back to
how you found them in Phase 0.

**Everything this run created, and nothing else.** If Phase 0 found the instance
non-empty, that content is not yours: do not delete it, do not rename it, do not
re-slug it, and do not move it into one of your folders. Every row reports
`createdAt` and `createdBy`, so check them against the moment your run started
rather than guessing from a name; the unconfirmed `delete` blast radius is
there to be read before you confirm. If you touched something pre-existing at
any point in this run, say so plainly in the report and restore it.

If anything refuses to delete, say so rather than leaving it unmentioned.

---

## Report

Finish with:

### Tool coverage

A row per tool, with what you called it for and whether it worked:

`list_components`, `describe_component`, `list_document_types`,
`describe_asset_metadata`, `find_documents`, `get_document`,
`get_document_nodes`, `find_assets`, `find_usages`, `create_document`,
`edit_document`, `create_variant`, `update_variant`, `manage_tree`,
`upload_asset`, `finish_asset_upload`, `update_asset`.

Mark anything you never managed to call, and why. If the server exposes a tool
this list does not name, say so; the list is meant to be exhaustive and a gap
in it is a finding.

### Edit ops coverage

Which of `add_component`, `set_props`, `edit_richtext`, `set_node_name`, `move`,
`delete`, `duplicate`, `add_symbol_ref`, `set_document_meta` you exercised.

### Assertions

| #   | Assertion                                                                     | Result |
| --- | ----------------------------------------------------------------------------- | ------ |
| 1   | `update_asset` with only `altText` kept existing tags                         |        |
| 2   | Uploaded assets reached `ready` before being referenced                       |        |
| 3   | Presigned upload completed, or was skipped because the client cannot PUT      |        |
| 4   | Variant edit did not change the baseline                                      |        |
| 5   | `find_documents` matched text that only the variant carries                   |        |
| 6   | A variant id from another document was refused                                |        |
| 7   | A moved page kept a single-segment `slugPath`                                 |        |
| 8   | `rename_slug` on a folder was refused                                         |        |
| 9   | Unconfirmed delete changed nothing and reported the blast radius              |        |
| 10  | `edit_richtext` changed only the addressed block                              |        |
| 11  | Node names set with `set_node_name` were readable via `get_document`          |        |
| 12  | Symbol content did not appear inline in the referencing page                  |        |
| 13  | A page created with `fromTemplate` arrived carrying the template's content    |        |
| 14  | That page inherited the template's document type without one being passed     |        |
| 15  | A page-tree folder was created with a name and no slug                        |        |
| 16  | Passing a slug to a page-tree folder was refused, with a reason               |        |
| 17  | A `document` link mark read back resolved to a `$link` carrying `slugPath`    |        |
| 18  | A richtext `asset` block round-tripped, carrying its dimensions back          |        |
| 19  | An `external` link kept its `target`, `query` and `anchor` verbatim           |        |
| 20  | A root-relative `/…` href was accepted as an `external` link                  |        |
| 21  | An `asset` link mark written as a bare id came back a resolved marker         |        |
| 22  | An `asset` link was refused on a field whose `linkKinds` omits `asset`        |        |
| 23  | An external href with no scheme was refused                                   |        |
| 24  | A `document` link given a documentId instead of a rowId was refused           |        |
| 25  | A plain `image` node was refused in favour of an `asset` node                 |        |
| 26  | A link mark written by `edit_richtext` survived, as one from `set_props` does |        |
| 27  | A stale `expect` was refused and left the block as the earlier edit set it    |        |
| 28  | `assembled: true` expanded the symbol inline; the plain read did not          |        |
| 29  | `update_variant` renamed and rescheduled a draft, keeping omitted fields      |        |
| 30  | `set_document_meta` wrote metadata that read back, its bare image id resolved |        |
| 31  | A template created with a `type` passed that type to its page                 |        |
| 32  | `get_document` read the symbol with `kind: "symbol"`, and refused it without  |        |
| 33  | Every pre-existing row from Phase 0 survived the run unrenamed and undeleted  |        |
| 34  | `get_document_nodes` read a block, a slot and reported an unknown id missing  |        |
| 35  | `set_props` with a stale `revision` was refused and changed nothing           |        |
| 36  | A list written back reordered kept each item's `__id`                         |        |
| 37  | A list written without `__id`s applied and was reported under `notes`         |        |
| 38  | `set_document_meta` with a stale `revision` was refused                       |        |

### Problems

Anything that failed, was confusing, needed a workaround, or where a tool
description told you something the tool then did not do. Quote the exact error
messages. Be specific; a vague "worked fine" is less useful than one precise
complaint.

### Errors worth keeping

Every refusal you triggered, expected or not, with its exact wording. These are
the messages a future agent has to act on, so say whether each one told you what
to do next.
