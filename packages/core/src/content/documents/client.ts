import type { DocumentTypeRegistry } from '#schema/document.js'

import {
  type VariantContext,
  variantContextInput,
} from '#cms/static/variant-context.js'

import type {
  DocumentCountArgs,
  DocumentFind,
  DocumentFindArgs,
  DocumentItem,
  DocumentMetas,
  DocumentTypeKey,
  FoundDocument,
  MetasOf,
} from './types.js'

import { whereVariable } from '../paging.js'
import { pagedReads } from '../reads.js'
import { type ContentSource, contentRequest } from '../source.js'
import { ContentDocumentItemsCountQuery } from './operations.js'
import {
  createDocumentPageReader,
  type DocumentClientOptions,
  readDocumentPage,
} from './page-reader.js'

export interface DocumentReads<
  M extends DocumentMetas,
  X extends VariantContext = VariantContext,
> {
  findOne<
    const T extends DocumentTypeKey<M> = DocumentTypeKey<M>,
    const F extends string = string,
    const E extends '$ancestors' = never,
  >(
    args?: Omit<DocumentFindArgs<M, T, F, E, X>, 'first' | 'after'>,
  ): Promise<FoundDocument<M, T, F, E> | null>
  /** Null when missing, showing no variant or, for live reads, not published. */
  get(id: string): Promise<DocumentItem<M> | null>
  /** Every matching page, page by page. */
  iterate<
    const T extends DocumentTypeKey<M> = DocumentTypeKey<M>,
    const F extends string = string,
    const E extends '$ancestors' = never,
  >(
    args?: Omit<DocumentFindArgs<M, T, F, E, X>, 'after' | 'offset'>,
  ): AsyncGenerator<FoundDocument<M, T, F, E>>
  [Symbol.asyncIterator](): AsyncGenerator<DocumentItem<M>>
}

/** `findOne`, `get`, `iterate` and `for await` built on a document `find`. */
export const documentReads = <
  M extends DocumentMetas,
  X extends VariantContext = VariantContext,
>(
  find: DocumentFind<M, X>,
) => pagedReads(find as never) as DocumentReads<M, X>

/** Typed reads of the pages of the registry's document types; meta is parsed with each type's schema. */
export function createDocumentClient<R extends DocumentTypeRegistry>(
  registry: R,
  source: ContentSource,
  options: DocumentClientOptions = {},
) {
  const reader = createDocumentPageReader(registry, options)
  const find = ((args = {}) =>
    readDocumentPage(source, reader, args)) as DocumentFind<MetasOf<R>>

  return {
    registry,
    /** One page of pages; pass `nextCursor` as `after` for the next. */
    find,
    ...documentReads(find),
    /** Matching pages, counted up to `cap` + 1. */
    async count<
      const T extends DocumentTypeKey<MetasOf<R>> = DocumentTypeKey<MetasOf<R>>,
    >(args: DocumentCountArgs<MetasOf<R>, VariantContext, T> = {}) {
      const data = await contentRequest(
        source,
        ContentDocumentItemsCountQuery,
        {
          published: reader.published,
          context: variantContextInput(args.context ?? options.context),
          filter: whereVariable(args.where),
          cap: args.cap ?? null,
        },
      )
      return data.documentItemsCount ?? 0
    },
  }
}

export type DocumentClient<R extends DocumentTypeRegistry> = ReturnType<
  typeof createDocumentClient<R>
>
