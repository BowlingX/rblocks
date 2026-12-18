import { HttpResponse } from 'msw/http'

import type { DocumentItemsRead } from '#gql/graphql.js'

import {
  type ContentDocumentItemFragment,
  mockContentDocumentItemsBatchQueryBlocks,
  mockFetchSubtreeQueryBlocks,
} from '#cms/static/__mocks__/msw.js'
import { defineDocument } from '#schema/document.js'
import { field } from '#schema/fields/index.js'

export const pageMeta = field.object({
  description: field.string({ label: 'Description' }),
})

export const postMeta = field.object({
  description: field.string({ label: 'Description' }),
  date: field.datetime({ label: 'Date', index: true }),
  kind: field.enum({
    label: 'Kind',
    options: [
      { value: 'news', label: 'News' },
      { value: 'guide', label: 'Guide' },
    ],
    index: true,
  }),
})

/** A page and a post type with indexed post meta. */
export const documentTypes = {
  page: defineDocument({ type: 'page', displayLabel: 'Page', meta: pageMeta }),
  post: defineDocument({ type: 'post', displayLabel: 'Post', meta: postMeta }),
}

const uuidOf = (index: number) =>
  `00000000-0000-7000-8000-0004${String(index).padStart(8, '0')}`

interface StoryPage {
  id: string
  type: 'page' | 'post'
  name: string
  slug: string
  parentId: string | null
  variants: { id: string; meta: Record<string, unknown> }[]
}

const page = (
  index: number,
  name: string,
  parentId: string | null,
  meta: Record<string, unknown> = {},
  type: StoryPage['type'] = 'page',
): StoryPage => ({
  id: uuidOf(index),
  type,
  name,
  slug: name.toLowerCase(),
  parentId,
  variants: [{ id: uuidOf(100 + index), meta }],
})

export const aboutId = uuidOf(1)
const blogId = uuidOf(5)
export const pinnedVariantId = uuidOf(200)

const team = page(2, 'Team', aboutId, { description: 'Who we are' })
team.variants.push({ id: pinnedVariantId, meta: { description: 'Meet us' } })

/** About > Team > Berlin, About > History, and a Blog with three posts. */
const storyPages: StoryPage[] = [
  page(1, 'About', null, { description: 'The company' }),
  team,
  page(3, 'Berlin', team.id, { description: 'Our office' }),
  page(4, 'History', aboutId, { description: 'Since 1999' }),
  page(5, 'Blog', null, { description: 'News and guides' }),
  ...(
    [
      ['Launch', '2026-03-01T00:00:00.000Z', 'news'],
      ['Setup', '2026-01-10T00:00:00.000Z', 'guide'],
      ['Funding', '2026-06-20T00:00:00.000Z', 'news'],
    ] as const
  ).map(([name, date, kind], index) =>
    page(6 + index, name, blogId, { description: name, date, kind }, 'post'),
  ),
]

const byId = new Map(storyPages.map((entry) => [entry.id, entry]))

function pathOf(entry: StoryPage): StoryPage[] {
  const parent = entry.parentId ? byId.get(entry.parentId) : undefined
  return parent ? [...pathOf(parent), entry] : [entry]
}

function variantOf(entry: StoryPage, read: DocumentItemsRead) {
  const pins = new Set(read.context?.variants)
  return (
    entry.variants.find((variant) => pins.has(variant.id)) ?? entry.variants[0]!
  )
}

const KEY_TESTS: Record<string, (entry: StoryPage, value: unknown) => boolean> =
  {
    $type: (entry, value) => entry.type === value,
    $parent: (entry, value) => entry.parentId === value,
    $within: (entry, value) =>
      pathOf(entry).some((above) => above.id === value),
    $id: (entry, value) => entry.id !== (value as { ne?: string }).ne,
  }

const matches = (
  entry: StoryPage,
  filter: Record<string, unknown>,
  meta: Record<string, unknown>,
) =>
  Object.entries(filter).every(([key, value]) =>
    (KEY_TESTS[key] ?? (() => meta[key] === value))(entry, value),
  )

function itemOf(
  entry: StoryPage,
  read: DocumentItemsRead,
): ContentDocumentItemFragment & { __typename: 'DocumentItem' } {
  const variant = variantOf(entry, read)
  const path = pathOf(entry)
  return {
    __typename: 'DocumentItem',
    rowId: entry.id,
    type: entry.type,
    name: entry.name,
    slugPath: path.map((above) => above.slug).join('/'),
    treePath: path.map((above) => above.id),
    status: 'PUBLISHED' as never,
    data: read.fields
      ? Object.fromEntries(
          read.fields.flatMap((key) =>
            key in variant.meta ? [[key, variant.meta[key]]] : [],
          ),
        )
      : variant.meta,
    publishedAt: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    variant: {
      __typename: 'DocumentItemVariant',
      rowId: variant.id,
      displayName: 'Baseline',
      startAt: null,
      endAt: null,
    },
  }
}

const treeKey = (entry: StoryPage) =>
  pathOf(entry)
    .map((above) => String(storyPages.indexOf(above)).padStart(2, '0'))
    .join('.')

function sortValue(entry: StoryPage, sort: string | null | undefined) {
  if (sort === '$name') return entry.name
  if (sort === 'date') return String(entry.variants[0]!.meta['date'])
  return treeKey(entry)
}

function readPage(read: DocumentItemsRead) {
  const filter = (read.filter ?? {}) as Record<string, unknown>
  const sorted = storyPages
    .filter((entry) => matches(entry, filter, variantOf(entry, read).meta))
    .toSorted((a, b) =>
      sortValue(a, read.sort).localeCompare(sortValue(b, read.sort)),
    )
  return {
    __typename: 'DocumentItemsBatchEntry' as const,
    items: (read.desc ? sorted.toReversed() : sorted)
      .slice(0, read.first ?? undefined)
      .map((entry) => itemOf(entry, read)),
  }
}

const treeRows = storyPages.map((entry) => {
  const path = pathOf(entry)
  return {
    __typename: 'PageNode' as const,
    rowId: `row-${entry.id}`,
    parentId: entry.parentId ? `row-${entry.parentId}` : null,
    slug: entry.slug,
    orderIndex: `a${storyPages.indexOf(entry)}`,
    sortPath: path.map((above) => `a${storyPages.indexOf(above)}`).join('.'),
    name: entry.name,
    nodeType: 'document' as const,
    icon: null,
    slugPath: path.map((above) => above.slug).join('/'),
    type: entry.type,
    documentId: entry.id,
  }
})

/** The mocked document reads and tree; `onBatch` sees every batch request. */
export const documentFieldHandlers = (onBatch?: () => void) => [
  mockContentDocumentItemsBatchQueryBlocks(({ variables }) => {
    onBatch?.()
    return HttpResponse.json({
      data: {
        documentItemsBatch: [variables.queries]
          .flat()
          .map((read) => readPage(read)),
      },
    })
  }),
  mockFetchSubtreeQueryBlocks(() =>
    HttpResponse.json({
      data: {
        subtree: { __typename: 'DocumentTreeConnection', nodes: treeRows },
      },
    }),
  ),
]
