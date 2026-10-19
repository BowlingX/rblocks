import * as z from 'zod'

import type { DocumentTypeRegistry } from '#schema/document.js'

import {
  type VariantContext,
  variantContextInput,
} from '#cms/static/variant-context.js'
import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'
import { ownValue } from '#utils/own-value.js'

import type { DocumentItem, DocumentMetas } from './types.js'

import {
  pageItems,
  type PagingArgs,
  pagingVariables,
  warnInvalid,
} from '../paging.js'
import { type ContentSource, contentRequest } from '../source.js'
import { treeOfPath } from '../tree.js'
import { documentData } from './meta.js'
import {
  ContentDocumentItemFragment,
  ContentDocumentItemsBatchQuery,
} from './operations.js'

export interface DocumentClientOptions {
  /** Reads drafts of every variant; the source's token needs `content:read`. */
  drafts?: boolean
  /** Default variant context for every read, including get/iterate and batches. */
  context?: VariantContext
  /** Called for a page of an unknown type or whose meta no longer fits its schema, which is skipped; defaults to a console warning. */
  onInvalidItem?: (id: string, error: z.ZodError) => void
}

/** One read of documents: `find` arguments. */
export interface DocumentQuery extends Omit<PagingArgs, 'search'> {
  fields?: readonly string[] | null
  expand?: readonly '$ancestors'[]
  context?: VariantContext
}

type ItemRow = FragmentType<typeof ContentDocumentItemFragment>

type PageRow = ItemRow & {
  ancestorsList?: readonly (ItemRow | null)[] | null
}

const unknownType = (type: string | null | undefined) =>
  new z.ZodError([
    {
      code: 'custom',
      path: ['type'],
      message: `Unknown document type ${JSON.stringify(type)}`,
      input: type,
    },
  ])

export const readsAncestors = (query: DocumentQuery) =>
  query.expand?.includes('$ancestors') ?? false

const rowIdOf = (row: ItemRow) => unmask(ContentDocumentItemFragment, row).rowId

function documentItem(
  registry: DocumentTypeRegistry,
  report: (id: string, error: z.ZodError) => void,
  row: ItemRow,
  fields: readonly string[] | undefined,
): DocumentItem<DocumentMetas> | null {
  const read = unmask(ContentDocumentItemFragment, row)
  const docType = ownValue(registry, read.type)
  const parsed = docType
    ? documentData(docType, read.data, fields)
    : { success: false as const, error: unknownType(read.type) }
  if (!parsed.success) {
    report(read.rowId, parsed.error)
    return null
  }
  return {
    id: read.rowId,
    type: read.type!,
    name: read.name,
    data: parsed.data,
    variant: {
      id: read.variant.rowId,
      name: read.variant.displayName,
      startAt: read.variant.startAt ?? null,
      endAt: read.variant.endAt ?? null,
    },
    status: read.status,
    createdAt: read.createdAt,
    updatedAt: read.updatedAt,
    publishedAt: read.publishedAt ?? null,
    tree: { ids: treeOfPath(read.treePath)!.ids, slugPath: read.slugPath },
  }
}

export function createDocumentPageReader(
  registry: DocumentTypeRegistry,
  options: DocumentClientOptions,
) {
  const report = options.onInvalidItem ?? warnInvalid('document')
  const toItem = (row: ItemRow, fields: readonly string[] | undefined) =>
    documentItem(registry, report, row, fields)
  return {
    published: !options.drafts,
    context: options.context,
    parsePage(
      listed: readonly (PageRow | null)[] | undefined,
      query: DocumentQuery,
    ) {
      const rows = (listed ?? []).flatMap((row) => (row ? [row] : []))
      const fields = query.fields ?? undefined
      return pageItems(
        rows,
        query,
        (row) => {
          const item = toItem(row, fields)
          if (!item || !row.ancestorsList) return item
          const ancestors = row.ancestorsList.flatMap(
            (ancestor) => (ancestor && toItem(ancestor, fields)) ?? [],
          )
          return { ...item, ancestors }
        },
        rowIdOf,
      )
    },
  }
}

type PageReader = ReturnType<typeof createDocumentPageReader>

export async function readDocumentPages(
  source: ContentSource,
  reader: PageReader,
  queries: readonly DocumentQuery[],
  ancestors: boolean,
) {
  const data = await contentRequest(source, ContentDocumentItemsBatchQuery, {
    queries: queries.map((query) => ({
      ...pagingVariables(query),
      fields: query.fields ? [...query.fields] : null,
      context: variantContextInput(query.context ?? reader.context),
    })),
    published: reader.published,
    ancestors,
  })
  return queries.map((query, index) =>
    reader.parsePage(data.documentItemsBatch[index]?.items, query),
  )
}

export async function readDocumentPage(
  source: ContentSource,
  reader: PageReader,
  query: DocumentQuery,
) {
  const [page] = await readDocumentPages(
    source,
    reader,
    [query],
    readsAncestors(query),
  )
  return page!
}
