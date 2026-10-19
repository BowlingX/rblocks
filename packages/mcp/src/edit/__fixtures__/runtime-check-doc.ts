import { createPageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { asset, link } from '@rblocks/core/fields'
import { type DocumentTypeRegistry, field } from '@rblocks/core/schema'
import * as Y from 'yjs'
import * as z from 'zod'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import { checkBatch } from '#edit/batch-check.js'
import { projectDocumentTypeRegistry } from '#registry/document-types.js'
import { collectReferenceFields } from '#registry/reference-fields.js'

import type { RuntimeCheckContext } from '../check-context.js'
import type { EditOp } from '../ops.js'

import { PAGE_ROW, PAGE_TARGET, READY_IMAGE } from './resolutions.js'

const registry = {
  hero: {
    type: 'hero',
    props: z.object({
      title: z.string().optional(),
      image: asset({ label: 'Background image' }),
      cta: link(),
    }),
    externalFields: [],
  },
  slider: {
    type: 'slider',
    props: z.object({}),
    slots: { slides: { allowedTypes: [{ type: 'hero' }] } },
    externalFields: [],
  },
  stack: {
    type: 'stack',
    props: z.object({}),
    slots: { children: {} },
    externalFields: [],
  },
  card: {
    type: 'card',
    props: z.object({
      seo: z.object({ title: z.string().optional() }).optional(),
      bag: z.record(z.string(), z.unknown()).optional(),
    }),
    externalFields: [],
  },
  list: {
    type: 'list',
    props: z.object({
      items: z.array(z.object({ body: z.object({}).loose() })),
    }),
    externalFields: [],
  },
  range: {
    type: 'range',
    props: z
      .object({
        min: z.number().optional(),
        max: z.number().optional(),
        label: z.string().trim().optional(),
        pair: z.object({ a: z.string(), b: z.string() }).optional(),
        tags: z
          .array(z.object({ title: z.string() }))
          .optional()
          .superRefine((tags = [], ctx) => {
            for (const [index, tag] of tags.entries()) {
              if (
                tags.findIndex((other) => other.title === tag.title) < index
              ) {
                ctx.addIssue({
                  code: 'custom',
                  message: 'tag titles repeat',
                  path: [index, 'title'],
                })
              }
            }
          }),
      })
      .refine(
        ({ min, max }) => min === undefined || max === undefined || min <= max,
        {
          message: 'min exceeds max',
        },
      ),
    externalFields: [],
  },
} as unknown as SchemaRegistry

function descriptor(type: string, extra: Partial<ComponentDescriptor> = {}) {
  return {
    type,
    propsSchema: {},
    slots: [],
    externalFields: [],
    richText: [],
    references: collectReferenceFields(registry[type]!.props),
    ...extra,
  }
}

function richTextAt(path: string) {
  return {
    path,
    features: 'auto' as const,
    assetKinds: 'any' as const,
    headingLevels: [1, 2, 3, 4, 5, 6],
    example: {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Example' }] },
      ],
    },
  }
}

const components: ComponentDescriptor[] = [
  descriptor('hero'),
  descriptor('card', { richText: [richTextAt('seo.intro')] }),
  descriptor('slider', {
    slots: [{ name: 'slides', allowedTypes: ['hero'] }],
  }),
  descriptor('stack', { slots: [{ name: 'children', allowedTypes: [] }] }),
  descriptor('list', { richText: [richTextAt('items.*.body')] }),
  descriptor('range'),
]

const documentTypeRegistry: DocumentTypeRegistry = {
  page: {
    type: 'page',
    meta: z.object({
      ogImageUrl: asset(),
      related: link(),
      summary: field.richtext({ assets: {} }),
      seo: z.object({ title: z.string().optional() }).optional(),
    }),
    externalFields: [],
  },
  event: {
    type: 'event',
    meta: z
      .object({ from: z.number().optional(), to: z.number().optional() })
      .refine(
        ({ from, to }) => from === undefined || to === undefined || from <= to,
        {
          message: 'from exceeds to',
        },
      ),
    externalFields: [],
  },
  restrictedPage: {
    type: 'restrictedPage',
    meta: z.object({}),
    allowedTypes: [registry['slider']!, registry['stack']!],
    externalFields: [],
  },
}
const documentTypes = projectDocumentTypeRegistry(documentTypeRegistry)

export function makeDoc(type?: string) {
  return createPageDocument({
    ydoc: new Y.Doc(),
    registry,
    type,
    documentTypeRegistry,
  })
}

export function checkContext(
  overrides: Partial<RuntimeCheckContext> = {},
): RuntimeCheckContext {
  return {
    components,
    schemaRegistry: registry,
    documentTypes,
    documentTypeRegistry,
    symbols: new Map(),
    assets: new Map([[READY_IMAGE.id, READY_IMAGE]]),
    links: new Map([[PAGE_ROW, PAGE_TARGET]]),
    items: new Map(),
    lookups: new Map(),
    ...overrides,
  }
}

export function check(doc: ReturnType<typeof makeDoc>, ...ops: EditOp[]) {
  return checkBatch(doc, ops, checkContext()).problems
}
