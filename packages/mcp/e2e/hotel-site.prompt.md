# Build the Adonis Hotels site: an MCP end-to-end exercise

You are connected to rblocks CMS over MCP. Build a small hotel website with it,
following the phases below in order. The point is not the website; it is to
exercise every tool the server exposes and report honestly on what worked.

## Rules

1. **Discover, never guess.** Call `list_components`, `describe_component`,
   `list_document_types`, `describe_asset_metadata` and `describe_collections`
   before authoring against them. Never invent a node id, asset id, row id or
   item id: read it back from the tool that created it, or from `get_document`
   / `find_assets` / `manage_tree` / `find_collection_items`.
2. **Copy the `example` documents.** Richtext props are ProseMirror JSON and node
   names do not follow HTML tag names. `describe_component` reports a copyable
   `example` per richtext field, and beside it the `linkKinds`, `assetKinds`,
   `headingLevels` and `singleBlock` that field accepts. Use them.
3. **Report failures, do not route around them.** If a tool refuses, record the
   exact message in your final report and continue with the next step. Do not
   retry a different way to make the run look clean; a refusal is a result. The
   one exception is a refusal the prompt tells you to expect.
4. **Do not submit a publish.** No tool here can, and you should not try.
   `publish_collection_item` and `unpublish_collection_item` only queue an item
   in the draft publish, which is what Phase 10 asks for.
5. Keep a running note of every id you create; the final phase needs them.
6. **A tool you cannot call is a result too.** The account and audit tools are
   offered to admins only, the screenshot tools only to a client that renders
   MCP Apps views, and your own client may refuse a call before it is sent.
   Record _not offered_ or _refused by the client_ with the wording you got and
   carry on; neither is a failure of the server.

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

Beside the pages the site has a journal. It lives in **collections** rather
than documents: `authors`, `categories` (a sortable tree), `posts` and
`redirects`. Phase 10 fills them; Phase 9 adds an offers strip whose cards take
their values from lookup catalogs.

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

If `list_document_types` reports a single type, say so now: assertions 14 and
31 then cannot tell an inherited type from the default one, and you mark them
_not distinguishable_ rather than passed.

Call `list_collections`, then `describe_collections` for **every** collection
in one call. Record per collection: whether it is publishable, sortable or a
tree (`parentField`), its `unique` keys, its `references`, its `sortKeys` and
what `removedOnDelete` names.

Also call `find_documents` without a query and `find_assets` with no
arguments, to see what already exists. Do the same with `manage_tree`
`action: "list"` on all four trees: search does not return folders, and it
does not span the symbol and template trees unless you ask it to by `kind`.
Read every collection with `find_collection_items` twice, plain and with
`deleted: true`: what sits in the trash is part of the baseline.

**Write down that baseline in full: every row id, item id, name and
`createdAt` you find.** It is what Phase 15 must leave untouched, and it is the
only way to tell content that was already here from content you made. If the
instance is not empty, keep your new slugs distinct from what is there and say
so.

Last, compare the tools your client offers with the list under _Tool coverage_
at the end of this prompt, and note what is missing on either side.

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

You will get back a `url`, a `method` and `headers`. Before you send anything,
call `finish_asset_upload` once. **Expect a refusal**, since storage holds no
file yet; record whether it told you what to do next. Then PUT the bytes
yourself with exactly those headers and call `finish_asset_upload` again. Put
the video in `Video/`.

**If you cannot perform an arbitrary binary HTTP PUT, stop and say so.** That is
a real and expected outcome for some clients, and it is exactly what the two
upload modes exist to distinguish. Record it as _skipped: client cannot PUT_,
not as a failure, and move on.

Either way, start one more presigned upload (`image/png`, any small
`sizeBytes`) and never send its bytes. Abandon it with `finish_asset_upload`
and `cancel: true`, then cancel it a second time and **expect a refusal**.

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
default content in `defaultProps`, so decide deliberately which of those props
to keep and which to replace.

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
  target is the bare asset id as `asset`, exactly as an asset prop takes one;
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

### Three refusals to trigger

Each is its own call, since a refused batch changes nothing and would hide the
ones after it.

1. An `asset` link mark on the **hero's** `subtitle`, a field whose `linkKinds`
   does not offer `asset`.
2. An `external` link whose href is the bare domain `adonis-hotels.gr`, with no
   scheme.
3. A `document` link written with the **documentId** you just read out of a
   resolved `$link`, instead of the row id. This is the mistake an agent makes
   after reading a document back, so the message matters more than most.

Record the exact wording of each, and say whether it told you what to write
instead. Phase 9 adds a fourth, on a field that takes no links at all.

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
  `expect` so a stale read refuses. Change the block's wording and not only its
  marks: `expect` compares the block's plain text, so an edit that only adds a
  link leaves the old `expect` true. Confirm the other blocks were untouched.
  Give the replacement block a link mark as well, so a link is proven to
  survive a per-block edit as well as a whole-field write.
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

Pick a block that holds a list, read it, and send the list back with its items
reordered and their `__id`s kept. Read the node again with
`get_document_nodes` and confirm each item kept its `__id` in the new order.
Then send the same list with every `__id` removed: the edit should apply and
report the replaced list under `notes`.

Guard the metadata the same way: `set_document_meta` with the
`metadataRevision` `get_document` reports, note the next one in the result, then
repeat the write with the **first** one. **Expect a refusal**.

Last, send keys the tools do not declare, each in its own call: a
`get_document_nodes` carrying an extra `depth: 1`, and an `edit_document` whose
`set_props` op carries `rev` in place of `revision`. **Expect both refused**,
each naming the key, and confirm the second changed nothing.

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
- `manage_tree` `action: "list"` again and confirm the structure, and that
  Riviera now sits before Adonis Blue.

## Phase 9: Offers and lookups

An `offerCard` takes part of its content from catalogs the app defines:
`describe_component` lists them under `lookups`, each with a `mode`. Call
`search_lookup` for all four before writing:

- `hotels` is a `search` lookup: pass a `query` (`blue`).
- `seasons` is a `list` lookup: call it without a `query` to get every option.
- `rooms` and `perks` are `tree` lookups: call them without a `query` and note
  how a group and its children are told apart.

On the home page add an `offersStrip` with its `offers` slot started empty, and
two `offerCard`s in it. Give each an `offer` built from option `value`s exactly
as returned (they are not all strings), real copy, an image and a `link` to a
hotel page.

Then, each in its own call:

- `search_lookup` with `values` set to what one card stores under
  `offer.hotels`, and confirm it labels them.
- `set_props` one card's `offer.season` to `monsoon`. **Expect a refusal**.
- `set_props` one card's `offer.room` to a group of the `rooms` tree rather
  than one of its children. **Expect a refusal**.
- put a link mark in the card's `title`, a richtext field that reports no
  `linkKinds`. **Expect a refusal**.

Record each message and whether it said what to write instead.

## Phase 10: The journal

Collection items are plain field records: no components, no slots, and a
`revision` that is a number.

### Fill it

Use `create_collection_items`, one call per collection unless a step says
otherwise, and keep every id it returns.

- **`authors`**: Eleni Markou, with an uploaded image as `avatar`, and Nikos
  Vale without one.
- **`categories`**, a sortable tree: `Islands` and `Food` at the top level
  first, then `Santorini` and `Crete` with `Islands` as their `parent`.
- **`posts`**, all three in one call:

  | Slug                | Date       | Featured | Category  | Author |
  | ------------------- | ---------- | -------- | --------- | ------ |
  | `santorini-at-dawn` | 2026-05-02 | yes      | Santorini | Eleni  |
  | `the-cretan-table`  | 2026-06-14 | no       | Crete     | Nikos  |
  | `island-hopping`    | 2026-07-01 | yes      | Islands   | Eleni  |

  Give each a title, the first one a `cover` image, and its `content` a
  paragraph holding a `document` link to the Adonis Caldera Suites page.

- **`redirects`**: `/journal-old` to the About page, permanent. The `target`
  takes the page row id.

`get_collection_item` the first post with
`expand: ["author", "category.parent"]`. Confirm the references read as `$item`
markers with the item beside them, two hops deep for the category, and that
the cover and the link in `content` came back resolved.

### Writes that must refuse

Each is its own call.

1. Two posts in one call: a new one (`winter-swim`) and one reusing the slug
   `santorini-at-dawn`. **Expect a refusal** naming the item that holds the
   slug. Then look for `winter-swim` and **assert it was not created**: a batch
   is all or none.
2. A post without a `date`.
3. A post whose `category` is an **author's** id.
4. `move_collection_item`: make `Islands` a child of `Santorini`.

### Upsert

Call `create_collection_items` on `posts` with `upsertKey: "slug"` and two
items: `the-cretan-table` with a new title, and `winter-swim`. Each still needs
every required field. Confirm the result reports one `updated` and one
`created`, that the first id is the one you already hold, and that the updated
post kept the `category` and `author` this call did not name.

### Read it

With `find_collection_items` on `posts`:

- `where: {"featured": true}`, ordered by `date` descending, `fields` cut down
  to `title` and `date`, and `count: true`.
- `where: {"category": {"within": ["<Islands id>"]}}`, then
  `where: {"category": "<Islands id>"}`. The first should match the posts filed
  under Santorini and Crete as well, the second only the one filed under
  Islands itself.
- an `$or` of two conditions, and a `search` for `santor`.
- `limit: 2`, then the next page with the `cursor`.
- `live: true`. **Assert it returns none of your posts**: nothing was
  published.
- `orderBy: "featured"`, which is indexed but no sort key. **Expect a
  refusal**.

### Order the tree

- `move_collection_item` `Food` to sit `before` `Islands`.
- Move `Crete` below `Food` with `parent`, then back below `Islands` with
  `position: "first"`.
- `find_collection_items` on `categories` ordered by `$tree`, and confirm that
  Food comes before Islands and Crete before Santorini.

### Guarded patch

`get_collection_item` a post and note its `revision`. `patch_collection_item`
its `featured` with that `revision`, then patch it again with the **same**
one. **Expect a refusal** naming the revision the item is at now. Then patch
`cover` to `null` on the first post and confirm its other fields were kept.

### On the page

Add to the home page a `blogPosts` block filtered to the `Islands` category,
with the items below it included, and a `featuredPosts` block holding two of
your posts. Both props take item ids. `get_document` and confirm they read back
as `$item` markers. Then write an **author's** id into `featuredPosts`.
**Expect a refusal**.

### Publish queue

Every collection here is publishable, so all of the above sits in the draft
publish and nothing is live. `unpublish_collection_item` a post: it was never
live, so **assert `queued` is false** and record the note. Then
`publish_collection_item` the same post and record what it reports. Neither
changes the live site.

## Phase 11: What uses what

`find_usages` answers what references a node or an item. Call it for:

- the `nodeRowId` of an image you placed in several spots, such as a hero, a
  page's metadata, the Imprint body and an author's avatar. Note how a
  referencing document and a referencing collection item are told apart, and
  what `inDraft` and `inPublished` report.
- the About page: the header symbol's navigation and the redirect link to it.
- the `Site Header` symbol. **Assert all seven pages are listed**; a page with
  two variants is listed once per variant.
- the asset folder `Hotels`: a folder covers everything below it.
- Eleni, by `itemId`: her posts, under `referencedByItem`.
- a post the `featuredPosts` block holds, by `itemId`: the home page.
- the `Islands` category, by `itemId`: a tree item covers the items below it,
  so the posts filed under Santorini and Crete count too.
- a well-formed UUID that names nothing: an empty result, not an error.

## Phase 12: The trash

Deleting a collection item moves it to the trash, and a reference to it is
dropped where `removedOnDelete` says so.

- `delete_collection_item` Eleni **without** `confirm`. Assert nothing was
  deleted, and record `wouldDelete`, `usedBy` and `removesReferencesIn`.
- Delete her with `confirm`. Read one of her posts: its `author` should now be
  empty, as `removesReferencesIn` announced.
- `find_collection_items` on `authors` with `deleted: true`: she is listed.
  `get_collection_item` her id and note `deletedAt`.
- `restore_collection_item` her. Read the post again and record whether its
  `author` came back with her.
- Delete `Islands` without `confirm` and note `wouldDelete`, then with it.
  Confirm `Santorini` and `Crete` went to the trash too. Restore `Islands` and
  confirm both came back below it.
- Create a throwaway author, delete it with `confirm`, then
  `purge_collection_items` it **without** `confirm` and record `wouldDelete`
  and `usedBy`. Purge it with `confirm` and assert `get_collection_item` no
  longer finds it.

## Phase 13: Previews

- `render_document` the home page. A client that shows MCP Apps renders it
  inline; any other gets a link to the editor preview. Record which you got.
- `render_document` the home page's `Summer 2026 · Heatwave` variant, and then
  only its slider by `nodeId`.
- `preview_component` a `hero` with two props overridden. Nothing is stored:
  confirm with `manage_tree` `action: "list"` that no page appeared.
- `preview_component` an `offerCard` whose `offer.season` is `monsoon`.
  **Expect a refusal**: a preview checks props as an edit does.
- If your client offers `screenshot_preview` and `read_preview_screenshot`,
  call the first for the home page and the second **once**. Record whether an
  image came back, or the exact answer and whether it told you to stop. If it
  offers neither, record _not offered_.

## Phase 14: Accounts and the audit trail

- `list_users`: find your own account, the one whose id your rows carry as
  `createdBy`. Then filter by `role` and by a `query`.
- `set_user_role` on **your own** account. **Expect a refusal**.
- `invite_user` with the email of an account that **already exists**.
  **Expect a refusal**. Do not invite a new address: an invitation is a real
  email, and no tool here removes the account again.
- `list_audit_log`:
  - `targetKind: "page"`, `action: "created"`, `from` set to when your run
    started. **Assert your seven pages are there**, each with you as `actor`.
  - `documentId` of the home page, as `find_documents` reports it: its history.
  - `targetKind: "collection_item"`: the deletes and restores of Phase 12.
  - `targetKind: "asset"`, `action: "uploaded"`.
  - `limit: 5`, then the next page with the `cursor`.

  Note what `via` reports about the client you are.

## Phase 15: Deletion guard, then clean up

First, prove the guard:

- `manage_tree` `action: "delete"` on the `Hotels` folder **without** `confirm`.
  Assert nothing was deleted and that it reported how many nodes would go and
  which slug paths are affected. Record those numbers.

Then remove everything this run created, passing `confirm: true`: every
collection item with `delete_collection_item`, then the pages, folders, symbol
and template, then the asset folders and their assets with `manage_tree`. Use
`manage_tree` `action: "list"` on all four trees at the end to show they are
back to how you found them in Phase 0.

Collection items go to the trash and no tool here empties it. List every
collection with `deleted: true` and report how many of this run's items the
trash holds, beside what Phase 0 found there.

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

- Documents: `list_components`, `describe_component`, `list_document_types`,
  `find_documents`, `get_document`, `get_document_nodes`, `create_document`,
  `edit_document`, `create_variant`, `update_variant`, `manage_tree`,
  `find_usages`, `search_lookup`.
- Assets: `describe_asset_metadata`, `find_assets`, `upload_asset`,
  `finish_asset_upload`, `update_asset`.
- Collections: `list_collections`, `describe_collections`,
  `find_collection_items`, `get_collection_item`, `create_collection_items`,
  `patch_collection_item`, `delete_collection_item`,
  `restore_collection_item`, `purge_collection_items`, `move_collection_item`,
  `publish_collection_item`, `unpublish_collection_item`.
- Previews: `render_document`, `preview_component`, and where the client
  renders MCP Apps views `screenshot_preview` and `read_preview_screenshot`.
- Admins only: `list_users`, `invite_user`, `set_user_role`, `list_audit_log`.

Mark anything you never managed to call, and why: _not offered_, _refused by
the client_ or a real failure. If the server exposes a tool this list does not
name, say so; the list is meant to be exhaustive and a gap in it is a finding.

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
| 18  | A richtext `asset` block round-tripped, its `kind` filled from the library    |        |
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
| 39  | `finish_asset_upload` before the bytes were sent was refused, saying to PUT   |        |
| 40  | A cancelled upload could not be cancelled a second time                       |        |
| 41  | A key a tool does not declare was refused by name, on a tool and on an op     |        |
| 42  | After the `before` move the list showed Riviera ahead of Adonis Blue          |        |
| 43  | `search_lookup` listed a `list` lookup whole and labelled stored `values`     |        |
| 44  | A value the lookup does not know and a group of a tree lookup were refused    |        |
| 45  | A batch of items with one taken slug created none of them                     |        |
| 46  | An id of another collection was refused in an item field and in a page prop   |        |
| 47  | `upsertKey` updated the held item and kept the fields the call did not name   |        |
| 48  | `within` matched posts of the child categories; the plain value did not       |        |
| 49  | `live: true` returned none of the unpublished posts                           |        |
| 50  | `expand` brought the author and the category's parent along                   |        |
| 51  | An `orderBy` that is no sort key was refused                                  |        |
| 52  | `move_collection_item` reordered siblings and moved an item to another parent |        |
| 53  | A parent below the item itself was refused                                    |        |
| 54  | `patch_collection_item` with a stale `revision` was refused                   |        |
| 55  | A collection prop on a page read back as `$item` markers                      |        |
| 56  | `unpublish_collection_item` on an item never live queued nothing              |        |
| 57  | `find_usages` listed every page embedding the header symbol                   |        |
| 58  | `find_usages` with `itemId` named the referencing items and the home page     |        |
| 59  | `find_usages` on a folder and on a tree item covered what sits below          |        |
| 60  | An unconfirmed item delete changed nothing and reported what uses the item    |        |
| 61  | A deleted author left the posts' `author` empty and was listed in the trash   |        |
| 62  | Deleting a tree item trashed the items below it; restoring brought them back  |        |
| 63  | `render_document` rendered inline or answered with an editor preview link     |        |
| 64  | `preview_component` stored nothing and refused an invalid prop                |        |
| 65  | The screenshot tools returned an image, a definite stop, or were not offered  |        |
| 66  | `set_user_role` on the own account was refused                                |        |
| 67  | `invite_user` for an existing email was refused                               |        |
| 68  | `list_audit_log` listed this run's seven page creations under its own actor   |        |
| 69  | After cleanup the four trees matched Phase 0 and every item sat in the trash  |        |
| 70  | A link mark in a field without `linkKinds` was refused, saying what to write  |        |
| 71  | A post without its required `date` was refused, naming the field              |        |

### Problems

Anything that failed, was confusing, needed a workaround, or where a tool
description told you something the tool then did not do. Quote the exact error
messages. Be specific; a vague "worked fine" is less useful than one precise
complaint.

### Errors worth keeping

Every refusal you triggered, expected or not, with its exact wording. These are
the messages a future agent has to act on, so say whether each one told you what
to do next.
