import * as z from 'zod'

import type {
  DocumentFieldKey,
  DocumentMetas,
  DocumentSortKey,
  DocumentTypeKey,
  DocumentWhere,
} from '#content/documents/types.js'
import type { ZodExternalField } from '#schema/type-utils.js'

import { schemaFields } from '#cms/collections/collection-fields.js'
import { PAGE_MAX } from '#content/page.js'
import { DOCUMENTS_RESOLVER_NAME } from '#schema/document.js'
import { withFieldMessages } from '#schema/field-messages.js'
import { field } from '#schema/fields/index.js'

import type { DocumentListConfig } from './config.js'
import type {
  DocumentQueryData,
  DocumentQueryValue,
  EditableMetaKey,
} from './types.js'

import { link } from '../link/link.js'
import {
  filterSizeProblems,
  listControls,
  type ListFields,
  systemSortLabel,
} from '../list-field/controls.js'
import { listField, type ListFieldMeta } from '../list-field/field.js'
import {
  coreLabel,
  countProblem,
  type LabelKey,
  labelled,
} from '../list-field/labels.js'
import { DEFAULT_LABELS, messages } from '../list-field/list-field.lang.js'
import { treeKeysOf } from '../reference/targets.js'

const SYSTEM_SORTS = new Map<string, LabelKey>([
  ['$tree', 'sortTree'],
  ['$name', 'sortName'],
  ['$createdAt', 'sortCreated'],
  ['$updatedAt', 'sortUpdated'],
  ['$publishedAt', 'sortPublished'],
])

export interface DocumentQueryOptions<
  M extends DocumentMetas,
  F extends string,
  E extends '$ancestors',
  R extends string,
> extends ListFieldMeta {
  /** Fixed conditions editors do not see; the listed types come from the first argument. */
  where?: Omit<DocumentWhere<M>, '$type'>
  /** Defaults to `$tree`. */
  orderBy?: DocumentSortKey<M>
  direction?: 'asc' | 'desc'
  /** At most 500. Defaults to 10. */
  first?: number
  /** The top-level meta fields to read, ones every listed type has; all of those when omitted. */
  fields?: readonly F[]
  /** `$ancestors` reads the pages above each page, topmost first. */
  expand?: readonly E[]
  /** Read meta fields shaped like component props under each page's `props`. */
  resolve?: readonly R[]
  /** What editors may change: the parent page and whether pages below it count, filters on indexed meta fields and orders per type, direction and count up to `max`. */
  editable?: {
    /** Editors pick the page whose pages the list shows; without one, it shows the top-level pages. */
    parent?: boolean
    /** With `parent`, editors may list every page below the picked one, or every page. */
    descendants?: boolean
    direction?: boolean
    first?: { max: number }
    types?: {
      [K in DocumentTypeKey<M>]?: {
        where?: readonly EditableMetaKey<M[K]>[]
        orderBy?: readonly DocumentSortKey<M, K>[]
      }
    }
  }
}

const metaFields = (type: string, meta: z.ZodObject): ListFields => ({
  shape: meta.shape as Record<string, z.ZodType>,
  columns: schemaFields(meta),
  source: (key, option) => ({
    documentType: type,
    field: key,
    ...(option !== undefined && { option }),
  }),
  treeKeys: (keys) => treeKeysOf(meta, keys),
})

function branchShape(
  type: string,
  meta: z.ZodObject,
  config: DocumentListConfig,
  problems: string[],
) {
  const { editable } = config
  const own = editable.types[type] ?? { where: [], orderBy: [] }
  return {
    ...(editable.parent && {
      parent: labelled(coreLabel('parentPage'), (label) => link(label)),
    }),
    ...(editable.descendants && {
      descendants: labelled(coreLabel('includeDescendants'), (label) =>
        field.boolean(label).default(false),
      ),
    }),
    ...listControls(
      metaFields(type, meta),
      { ...editable, ...own },
      { where: config.where, orderBy: config.orderBy ?? '$tree' },
      (key) => systemSortLabel(SYSTEM_SORTS, key),
      problems,
    ),
  }
}

function storedSchema(
  types: DocumentMetas,
  config: DocumentListConfig,
  problems: string[],
) {
  const branches = config.types.map((type) => {
    const own: string[] = []
    const shape = branchShape(type, types[type]!, config, own)
    problems.push(
      ...own.map((problem) =>
        config.types.length > 1 ? `type "${type}": ${problem}` : problem,
      ),
    )
    return { type, shape }
  })
  if (branches.length === 1) return z.object(branches[0]!.shape).default({})
  const union = field.discriminatedUnion(
    'type',
    branches.map(({ type, shape }) =>
      z.object({ type: z.literal(type), ...shape }),
    ) as never,
    { discriminatorLabel: DEFAULT_LABELS.documentType },
  )
  return withFieldMessages(union.default({ type: config.types[0] } as never), {
    discriminator: {
      label: messages.documentType,
      options: Object.fromEntries(
        config.types.map((type) => [type, { documentType: type }]),
      ),
    },
  })
}

function readProblems(
  types: DocumentMetas,
  { fields, resolve }: Pick<DocumentListConfig, 'fields' | 'resolve'>,
) {
  const shapes = Object.values(types).map((meta) => meta.shape)
  const shared = (key: string) => shapes.every((shape) => key in shape)
  const read = new Set(
    fields ?? Object.keys(shapes[0] ?? {}).filter((key) => shared(key)),
  )
  return [
    ...(shapes.length === 0 ? ['name at least one document type.'] : []),
    ...(fields ?? [])
      .filter((key) => !shared(key))
      .map((key) => `field "${key}" is not a meta field of every type.`),
    ...resolve
      .filter((path) => !read.has(path))
      .map((path) => `resolve "${path}" is no read field.`),
  ]
}

function structureProblems(
  fixed: Record<string, unknown>,
  { parent, descendants }: DocumentListConfig['editable'],
) {
  return [
    ...(parent && ('$parent' in fixed || '$within' in fixed)
      ? ['where.$parent and where.$within leave no room for editable.parent.']
      : []),
    ...(descendants && !parent
      ? ['editable.descendants needs editable.parent.']
      : []),
    ...(descendants && '$id' in fixed
      ? ['where.$id leaves no room for editable.descendants.']
      : []),
  ]
}

function whereProblems({ where, editable, types }: DocumentListConfig) {
  const fixed = where ?? {}
  const listed = new Set(types)
  const filters = Object.values(editable.types).map((own) => own.where.length)
  return [
    ...('$type' in fixed
      ? ['where.$type: pass the listed types as the first argument.']
      : []),
    ...structureProblems(fixed, editable),
    ...Object.keys(editable.types)
      .filter((type) => !listed.has(type))
      .map((type) => `editable.types names "${type}", which is not listed.`),
    ...filterSizeProblems(
      where,
      1 +
        Math.max(0, ...filters) +
        Number(editable.parent) +
        Number(editable.parent && editable.descendants),
    ),
  ]
}

const sorted = (keys: readonly string[] | undefined) =>
  [...(keys ?? [])].toSorted()

/** One page of documents of the given types as a component prop; editors change only what `editable` allows. Blocks do not know the page they render in, so lists of nearby pages take an editor-picked `parent`. */
export function documentQuery<
  const M extends DocumentMetas,
  const F extends DocumentFieldKey<M> = DocumentFieldKey<M>,
  const E extends '$ancestors' = never,
  const R extends F = never,
>(types: M, options: DocumentQueryOptions<M, F, E, R> = {}) {
  const problems: string[] = []
  const editable = options.editable ?? {}
  const config: DocumentListConfig = {
    types: Object.keys(types).toSorted(),
    fields: options.fields ? sorted(options.fields) : null,
    expand: options.expand?.includes('$ancestors' as E) ? ['$ancestors'] : [],
    resolve: sorted(options.resolve),
    where: options.where ? { ...options.where } : null,
    orderBy: options.orderBy ?? null,
    direction: options.direction ?? 'asc',
    first: options.first ?? 10,
    editable: {
      parent: editable.parent ?? false,
      descendants: editable.descendants ?? false,
      direction: editable.direction ?? false,
      firstMax: editable.first?.max ?? null,
      types: Object.fromEntries(
        Object.entries(editable.types ?? {}).map(([type, own]) => [
          type,
          { where: sorted(own?.where), orderBy: sorted(own?.orderBy) },
        ]),
      ),
    },
  }
  problems.push(...readProblems(types, config), ...whereProblems(config))
  countProblem(problems, 'first', config.first, PAGE_MAX)
  countProblem(
    problems,
    'editable.first.max',
    config.editable.firstMax ?? 1,
    PAGE_MAX,
  )
  const stored = storedSchema(types, config, problems)
  return listField(
    `Document field for ${config.types.map((type) => `"${type}"`).join(', ')}`,
    DOCUMENTS_RESOLVER_NAME,
    stored,
    config,
    options,
    problems,
  ) as unknown as z.ZodType<DocumentQueryValue<M>> &
    ZodExternalField<
      DocumentQueryData<M, F, E, R>,
      DocumentQueryValue<M> & { after?: string | null }
    >
}
