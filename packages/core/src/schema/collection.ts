import type { ReactNode } from 'react'

import type * as z from 'zod'

import type { StringKeyOf } from './type-utils.js'

import { collectExternalFields } from './component.js'
import { getFieldMeta, isPlainStringSchema } from './schema-utils.js'

export const COLLECTION_NAME = /^[a-z][a-z0-9_-]{0,62}$/u

/** The built-in resolver of `collectionQuery` and `collectionPick` fields. */
export const COLLECTION_RESOLVER_NAME = 'blocks:collection'

export interface CollectionSchema<
  TFields extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
  TSortable extends boolean = boolean,
  TName extends string = string,
  TParent extends string = string,
  TSlug extends string = string,
> {
  /** Unique identifier, e.g. `redirects` or `blog-posts`: lowercase letters, digits, `-` and `_`. Also the database key, so renaming it starts a new collection. */
  name: TName
  /** Shown in the editor's collection list. */
  label?: string
  description?: string
  icon?: ReactNode
  /** The item fields, built with the same field builders as component props. */
  fields: TFields
  /** Top-level text field naming an item in lists, pickers and search, where it ranks highest. */
  titleField: StringKeyOf<z.output<TFields>>
  /** Optional partial defaults for a new item. */
  defaultValues?: () => Partial<z.input<TFields>>
  /** Items go live through the publish flow. Without it every save is live at once, as for form submissions. */
  publishable?: boolean
  /** Published items are readable with published-content access, e.g. by the site. Without it only editors read them. */
  publicRead?: boolean
  /** Items keep a manual order editors arrange by dragging, queryable as `$order`. */
  sortable?: TSortable
  /** Makes the collection a tree: the indexed reference to its own collection, e.g. `reference('categories', { index: true })`, that names each item's parent. Roots have none. */
  parentField?: TParent
  /** In a tree, the top-level text field holding each item's segment of its slug path, e.g. `islands` in `travel/islands`. Slug paths are unique per collection and follow moves and renames. */
  slugField?: TSlug
}

export type CollectionRegistry = Record<string, CollectionSchema>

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
>(input: CollectionSchema<TFields, TSortable, TName, TParent, TSlug>) {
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
      ({ resolver }) => resolver === COLLECTION_RESOLVER_NAME,
    )
  ) {
    throw new Error(
      `Collection "${name}": item fields cannot list collection items; read related items through reference fields.`,
    )
  }
  if (!isTitleSchema(fields.shape[titleField] as z.ZodType | undefined)) {
    throw new Error(
      `Collection "${name}": titleField "${titleField}" must name a top-level plain text field.`,
    )
  }
  return input
}
