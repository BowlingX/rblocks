import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import {
  emptySchema,
  graphicSchema,
  idSchema,
  languageTagSchema,
} from './primitives.js'
import { described, named } from './registry.js'

const revisionSchema = described(
  z.string().min(1).nullable(),
  "Moves with every schema, label and flag the site's code defines and with its components' default values; null where the site says none, as in development without a build.",
)

const collectionOptionSchema = named(
  'CollectionOption',
  z.strictObject({ value: z.string(), label: z.string() }),
  'A value a text field takes, with its label.',
)

const collectionFieldSchema = named(
  'CollectionField',
  z.strictObject({
    key: z.string().min(1),
    label: z.string(),
    kind: z.enum([
      'text',
      'number',
      'boolean',
      'time',
      'asset',
      'link',
      'item',
    ]),
    multiple: described(z.boolean(), 'A list of assets, links or items.'),
    indexed: described(z.boolean(), 'The backend filters by it.'),
    sortable: described(
      z.boolean(),
      'Indexed and single-valued, so the backend sorts by it.',
    ),
    unique: described(z.boolean(), 'No two items hold the same value.'),
    collection: described(
      z.string().min(1).optional(),
      'The collection an item field references.',
    ),
    options: described(
      z.array(collectionOptionSchema).optional(),
      'The values a text field takes, in its order; absent for free text.',
    ),
    time: described(
      z.enum(['date', 'datetime']).optional(),
      'What a time field holds: a calendar day as yyyy-MM-dd, or a moment.',
    ),
  }),
  'A top-level field a list of items can show as a column: a single value, assets, links or items.',
)

const removedReferenceSchema = named(
  'RemovedReference',
  z.strictObject({ collection: z.string().min(1), field: z.string().min(1) }),
  'A reference field that lets go of a deleted item.',
)

const collectionSummarySchema = named(
  'CollectionSummary',
  z.strictObject({
    name: z.string().min(1),
    label: z.string(),
    description: z.string().optional(),
    icon: described(
      graphicSchema.nullable(),
      'Null without an icon, or one that renders no single svg.',
    ),
    titleField: z.string().min(1),
    slugField: described(
      z.string().min(1).optional(),
      'In a tree, the field holding each slug path segment.',
    ),
    parentField: described(
      z.string().min(1).optional(),
      'Makes the collection a tree: the self-reference naming each parent.',
    ),
    publishable: described(
      z.boolean(),
      'Items go live through the publish flow; otherwise every save is live.',
    ),
    publicRead: z.boolean(),
    sortable: described(z.boolean(), 'Items keep an order editors arrange.'),
    previewable: described(
      z.boolean(),
      'Items have pages that site.preview opens.',
    ),
    fields: z.array(collectionFieldSchema),
    sortKeys: described(
      z.array(z.string().min(1)),
      'Keys the backend sorts by: indexed single values, then system keys such as $updatedAt or $tree.',
    ),
    filterKeys: described(
      z.array(z.string().min(1)),
      'System keys the backend filters by beside the indexed fields, such as $updatedAt or $status.',
    ),
    upsertKeys: described(
      z.array(z.string().min(1)),
      'Unique fields an import can match existing items by.',
    ),
    deletesSubtree: described(
      z.boolean(),
      'Deleting a tree item deletes the items below it.',
    ),
    removedOnDelete: described(
      z.array(removedReferenceSchema),
      'Fields of other items that let go of a deleted item; the rest keep holding it.',
    ),
  }),
)

const documentTypeSchema = named(
  'DocumentTypeSummary',
  z.strictObject({
    type: z.string().min(1),
    label: z.string(),
    icon: described(
      graphicSchema.nullable(),
      'Null without an icon, or one that renders no single svg.',
    ),
    fields: described(
      z.array(z.string().min(1)),
      'The names of its properties, which forms.describe describes; empty for a type without properties.',
    ),
  }),
  'A type of page a site defines.',
)

const siteSummarySchema = named(
  'SiteSummary',
  z.strictObject({
    revision: revisionSchema,
    locale: described(
      languageTagSchema,
      'The language labels are described in.',
    ),
    collections: described(
      z.array(collectionSummarySchema),
      'The collections the site defines, which the backend may not have synced yet.',
    ),
    documentTypes: described(
      z.array(documentTypeSchema),
      'The types a new page or template can have, in the order the site lists them; empty for a site without types, whose pages have no properties.',
    ),
    assetMetadata: described(
      z.boolean(),
      'The site defines its own asset metadata, which forms.describe describes.',
    ),
    preview: described(
      z.boolean(),
      'The site has a preview route for site.preview.',
    ),
  }),
)

const previewTargetSchema = named(
  'PreviewTarget',
  z.union([
    z.strictObject({
      kind: z.literal('item'),
      collection: z.string().min(1),
      itemId: idSchema,
    }),
    z.strictObject({ kind: z.literal('document'), documentId: idSchema }),
  ]),
)

export type PreviewTarget = z.infer<typeof previewTargetSchema>

export const sitePageMessages = defineMessages({
  'site.changed': event(
    'What site.describe answers changed, such as after a code reload or a locale change; forms described before are stale.',
    z.strictObject({ revision: revisionSchema, locale: languageTagSchema }),
  ),
})

export const siteNativeMessages = defineMessages({
  'site.describe': request(
    "The site's collections, document types, asset metadata and preview, in the page's language.",
    emptySchema,
    siteSummarySchema,
  ),
  'site.preview': request(
    "The page of an item or document on the site. Draft starts draft preview with the page's own session, so it shows in the web views of this session; live answers the published page, for a web view without that session. A target without a page in that state is not_found; what the site refuses is rejected, with its reason.",
    z.strictObject({ target: previewTargetSchema, live: z.boolean() }),
    z.strictObject({ href: z.string().min(1) }),
  ),
  'site.endPreview': request(
    "Ends draft preview in the page's session.",
    emptySchema,
    emptySchema,
  ),
})
