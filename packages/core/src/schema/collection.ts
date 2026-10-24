import type { ReactNode } from 'react'

import type * as z from 'zod'

import type { StringKeyOf } from './type-utils.js'

import { collectExternalFields } from './component.js'
import { DOCUMENTS_RESOLVER_NAME } from './document.js'
import { getFieldMeta } from './field-meta.js'
import { isPlainStringSchema } from './unwrap.js'

export const COLLECTION_NAME = /^[a-z][a-z0-9_-]{0,62}$/u

/** Resolver name of `collectionQuery` and `collectionPick` fields. */
export const COLLECTION_RESOLVER_NAME = 'blocks:collection'

export interface CollectionSchema<
  TFields extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
  TSortable extends boolean = boolean,
  TName extends string = string,
  TParent extends string = string,
  TSlug extends string = string,
  TPublishable extends boolean = boolean,
> {
  /** Lowercase letters, digits, `-` and `_`; also the database key, so renaming starts a new collection. */
  name: TName
  /** Shown in the editor's collection list. */
  label?: string
  description?: string
  icon?: ReactNode
  /** Built with the same field builders as component props. */
  fields: TFields
  /** Top-level text field naming an item in lists, pickers and search. */
  titleField: StringKeyOf<z.output<TFields>>
  /** Partial defaults for a new item. */
  defaultValues?: () => Partial<z.input<TFields>>
  /** Items go live through the publish flow; without it every save is live at once. */
  publishable?: TPublishable
  /** Published items are readable with published-content access; without it only editors read them. */
  publicRead?: boolean
  /** Page URL for an item, enabling Open draft / Open live in the editor. Uses saved data from the selected source; null when the item has no page. */
  previewUrl?(item: { id: string; data: z.output<TFields> }): string | null
  /** Items keep a manual order editors arrange, sortable by `$order`. */
  sortable?: TSortable
  /** Makes the collection a tree: the indexed self-reference naming each item's parent. */
  parentField?: TParent
  /** In a tree, the text field holding each item's slug path segment; paths are unique and follow moves. */
  slugField?: TSlug
}

export type CollectionRegistry = Record<string, CollectionSchema>

/** A collection's label, or its name when the registry does not know it. */
export const collectionLabel = (
  collections: CollectionRegistry | undefined,
  name: string,
) => collections?.[name]?.label ?? name

function isTitleSchema(schema: z.ZodType | undefined) {
  return (
    schema !== undefined &&
    isPlainStringSchema(schema) &&
    getFieldMeta(schema)?.widget !== 'password'
  )
}

export function defineCollection<
  TFields extends z.ZodObject<z.ZodRawShape>,
  const TSortable extends boolean = false,
  const TName extends string = string,
  const TParent extends keyof z.output<TFields> & string = never,
  const TSlug extends StringKeyOf<z.output<TFields>> = never,
  const TPublishable extends boolean = false,
>(
  input: CollectionSchema<
    TFields,
    TSortable,
    TName,
    TParent,
    TSlug,
    TPublishable
  >,
) {
  const { name, fields, titleField } = input
  if (!COLLECTION_NAME.test(name)) {
    throw new Error(
      `Collection name "${name}" is invalid: use lowercase letters, digits, "-" and "_", starting with a letter (at most 63 characters).`,
    )
  }
  const reserved = Object.keys(fields.shape).filter((key) =>
    key.startsWith('$'),
  )
  if (reserved.length > 0) {
    throw new Error(
      `Collection "${name}": field names must not start with "$" (${reserved.join(', ')}); the prefix marks system fields.`,
    )
  }
  if (
    collectExternalFields(fields).some(
      ({ resolver }) =>
        resolver === COLLECTION_RESOLVER_NAME ||
        resolver === DOCUMENTS_RESOLVER_NAME,
    )
  ) {
    throw new Error(
      `Collection "${name}": item fields cannot list collection items or documents; read related items through reference fields.`,
    )
  }
  if (!isTitleSchema(fields.shape[titleField] as z.ZodType | undefined)) {
    throw new Error(
      `Collection "${name}": titleField "${titleField}" must name a top-level plain text field.`,
    )
  }
  return input
}
