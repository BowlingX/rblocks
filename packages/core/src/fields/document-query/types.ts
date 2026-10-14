import type {
  DocumentMetas,
  DocumentTypeKey,
  DocumentWithProps,
  FoundDocument,
} from '#content/documents/types.js'
import type { IndexEntries } from '#content/field-entries.js'
import type { Page } from '#content/page.js'

import type { LinkFieldValue } from '../link/types.js'

/** Indexed top-level meta fields of `S` editors may filter by. */
export type EditableMetaKey<S> = Exclude<
  IndexEntries<S>['key'],
  `${string}.${string}`
>

/** What a document list stores: the listed type, when there are several, and the query parts editors may change. */
export type DocumentQueryValue<M extends DocumentMetas> = {
  [K in DocumentTypeKey<M>]: {
    type?: K
    /** The page whose pages the list shows; the top-level pages without one. */
    parent?: LinkFieldValue | null
    /** Lists every page below `parent`, or every page without one, instead of the pages directly below. */
    descendants?: boolean
    where?: Readonly<Record<string, unknown>>
    within?: Readonly<Record<string, boolean>>
    orderBy?: string
    direction?: 'asc' | 'desc'
    first?: number
  }
}[DocumentTypeKey<M>]

/** One listed page with its `resolve` fields under `props`. */
export type DocumentQueryItem<
  M extends DocumentMetas,
  F extends string,
  E extends '$ancestors',
  R extends string,
> = [R] extends [never]
  ? FoundDocument<M, DocumentTypeKey<M>, F, E>
  : DocumentWithProps<M, FoundDocument<M, DocumentTypeKey<M>, F, E>, R>

export type DocumentQueryData<
  M extends DocumentMetas,
  F extends string,
  E extends '$ancestors',
  R extends string,
> = Page<DocumentQueryItem<M, F, E, R>>
