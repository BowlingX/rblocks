import { sortBy, uniqBy } from 'es-toolkit'
import * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'

import {
  collectionDeleteRules,
  referenceFieldTarget,
  referenceOnDelete,
  referenceTarget,
} from '#fields/reference/targets.js'
import { collectFieldPaths } from '#schema/field-paths.js'
import { isPlainStringSchema } from '#schema/schema-utils.js'

import { type ClassifiedField, classifyField } from './classify.js'
import { compileJsonPath } from './json-path.js'
import {
  type ContentIndexSpec,
  contentIndexSpecSchema,
  INDEX_KEY_SEGMENT,
  type SearchEntry,
  type SearchWeight,
  type ValueEntry,
} from './schema.js'

const SEARCHABLE_VALUES = new Set(['richtext', 'text', 'number'])
const UNIQUE_KINDS = new Set(['text', 'uuid'])

export class ContentIndexSpecError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(
      `Invalid search or index markers:\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
    )
    this.name = 'ContentIndexSpecError'
  }
}

export interface ContentIndexSources {
  components?: Readonly<Record<string, { props: z.ZodType }>>
  documents?: Readonly<Record<string, { meta: z.ZodType }>>
  collections?: readonly CollectionSchema[]
}

interface Owner {
  label: string
  weight: SearchWeight
  /** Set for collections, the only owners whose fields can be indexed. */
  titleField?: string
  /** The collection's name, the only one its references may name instead of passing the collection. */
  collection?: string
}

function fieldLabel(owner: Owner, field: ClassifiedField) {
  return `${owner.label} field "${field.visit.path.join('.')}"`
}

function jsonPathOf(field: ClassifiedField) {
  return compileJsonPath(field.segments, field.visit.branches)
}

function searchEntry(
  field: ClassifiedField,
  owner: Owner,
  problems: string[],
): SearchEntry[] {
  const { path } = field.visit
  const title = path.length === 1 && path[0] === owner.titleField
  if (!(field.markers.search ?? (field.searchByDefault || title))) return []
  if (!SEARCHABLE_VALUES.has(field.value)) {
    problems.push(
      `${fieldLabel(owner, field)}: search needs a text, number or richtext value.`,
    )
    return []
  }
  return [
    {
      path: jsonPathOf(field),
      weight: title ? 'A' : owner.weight,
      richtext: field.value === 'richtext',
    },
  ]
}

function valueProblem(
  field: ClassifiedField,
  owner: Owner,
  multiple: boolean,
  keySegments: readonly string[],
) {
  if (owner.titleField === undefined) {
    return 'index applies to collection fields only.'
  }
  if (field.value === 'richtext' || field.value === 'opaque') {
    return 'index needs a text, number, boolean, date or reference value.'
  }
  if (
    field.markers.index === 'unique' &&
    (multiple || !UNIQUE_KINDS.has(field.value))
  ) {
    return 'unique needs a single text or reference value.'
  }
  return keySegments.every((segment) => INDEX_KEY_SEGMENT.test(segment))
    ? null
    : 'indexed field names may only contain letters, digits, "-" and "_".'
}

function valueEntry(
  field: ClassifiedField,
  owner: Owner,
  problems: string[],
): ValueEntry[] {
  if (!field.markers.index) return []
  const multiple = field.segments.includes('*')
  const keySegments = field.visit.path.filter((segment) => segment !== '*')
  const problem = valueProblem(field, owner, multiple, keySegments)
  if (problem) {
    problems.push(`${fieldLabel(owner, field)}: ${problem}`)
    return []
  }
  return [
    {
      key: keySegments.join('.'),
      kind: field.value as ValueEntry['kind'],
      unique: field.markers.index === 'unique',
      multiple,
      paths: [jsonPathOf(field)],
    },
  ]
}

function mergeValues(entries: ValueEntry[], owner: Owner, problems: string[]) {
  const byKey = new Map<string, ValueEntry>()
  for (const entry of entries) {
    const existing = byKey.get(entry.key)
    if (!existing) {
      byKey.set(entry.key, entry)
    } else if (
      existing.kind !== entry.kind ||
      existing.unique !== entry.unique
    ) {
      problems.push(
        `${owner.label} field "${entry.key}": its union branches index different kinds or uniqueness.`,
      )
    } else {
      byKey.set(entry.key, {
        ...existing,
        multiple: existing.multiple || entry.multiple,
        paths: [...new Set([...existing.paths, ...entry.paths])].toSorted(),
      })
    }
  }
  return sortBy([...byKey.values()], [(entry) => entry.key])
}

function referenceProblem(field: ClassifiedField, owner: Owner) {
  if (field.value !== 'uuid') return []
  const target = referenceTarget(field.visit.schema)
  return typeof target === 'string' && target !== owner.collection
    ? [
        `${fieldLabel(owner, field)}: a reference may name only its own collection; pass the collection "${target}" itself.`,
      ]
    : []
}

function deleteRuleProblem(field: ClassifiedField, owner: Owner) {
  return referenceOnDelete(field.visit.schema) &&
    (owner.collection === undefined || field.visit.path.length !== 1)
    ? [
        `${fieldLabel(owner, field)}: onDelete applies to top-level reference fields of collections only.`,
      ]
    : []
}

function ownerEntries(schema: z.ZodType, owner: Owner, problems: string[]) {
  const fields = collectFieldPaths(schema, classifyField)
  problems.push(
    ...fields.flatMap((field) => [
      ...referenceProblem(field, owner),
      ...deleteRuleProblem(field, owner),
    ]),
  )
  const search = fields.flatMap((field) => searchEntry(field, owner, problems))
  return {
    search: sortBy(
      uniqBy(search, (entry) => `${entry.richtext}:${entry.path}`),
      [(entry) => entry.path],
    ),
    values: mergeValues(
      fields.flatMap((field) => valueEntry(field, owner, problems)),
      owner,
      problems,
    ),
  }
}

function searchOwners<T>(
  registry: Readonly<Record<string, T>>,
  schemaOf: (entry: T) => z.ZodType,
  kind: string,
  weight: SearchWeight,
  problems: string[],
) {
  return Object.fromEntries(
    Object.entries(registry).flatMap(([type, entry]) => {
      const owner = { label: `${kind} "${type}"`, weight }
      const { search } = ownerEntries(schemaOf(entry), owner, problems)
      return search.length > 0 ? [[type, { search }]] : []
    }),
  )
}

function parentFieldProblem(
  collection: CollectionSchema,
  values: readonly ValueEntry[],
) {
  const { name, parentField } = collection
  if (!parentField) return []
  const entry = values.find((value) => value.key === parentField)
  const own = referenceFieldTarget(collection, parentField)?.name === name
  return own && entry && !entry.multiple && !entry.unique
    ? []
    : [
        `Collection "${name}": parentField "${parentField}" must name a single reference to "${name}" with index: true.`,
      ]
}

function slugFieldProblem({
  name,
  fields,
  parentField,
  slugField,
}: CollectionSchema) {
  if (!slugField) return []
  const field = fields.shape[slugField] as z.ZodType | undefined
  return parentField && field && isPlainStringSchema(field)
    ? []
    : [
        `Collection "${name}": slugField "${slugField}" must name a top-level text field of a collection with a parentField.`,
      ]
}

function collectionSpec(collection: CollectionSchema, problems: string[]) {
  const { name, titleField, parentField, slugField } = collection
  const owner = {
    label: `Collection "${name}"`,
    weight: 'B' as const,
    titleField,
    collection: name,
  }
  const entries = ownerEntries(collection.fields, owner, problems)
  problems.push(
    ...parentFieldProblem(collection, entries.values),
    ...slugFieldProblem(collection),
  )
  const rules = collectionDeleteRules(collection)
  return {
    titleField,
    publishable: collection.publishable ?? false,
    publicRead: collection.publicRead ?? false,
    sortable: collection.sortable ?? false,
    ...(parentField ? { parentField } : {}),
    ...(slugField ? { slugField } : {}),
    ...(rules.length > 0 ? { deleteRules: rules } : {}),
    ...entries,
    dataSchema: z.toJSONSchema(collection.fields, {
      io: 'output',
      unrepresentable: 'any',
    }),
  }
}

/**
 * Derives the content index spec from an app's schemas: per component type and
 * document type the searchable paths, per collection also the indexed values.
 * Collects every invalid marker and throws them together.
 */
export function buildContentIndexSpec({
  components = {},
  documents = {},
  collections = [],
}: ContentIndexSources) {
  const problems: string[] = []
  const spec: ContentIndexSpec = {
    version: 1,
    components: searchOwners(
      components,
      (component) => component.props,
      'Component',
      'D',
      problems,
    ),
    documents: searchOwners(
      documents,
      (document) => document.meta,
      'Document type',
      'C',
      problems,
    ),
    collections: Object.fromEntries(
      collections.map((collection) => [
        collection.name,
        collectionSpec(collection, problems),
      ]),
    ),
  }
  const parsed = contentIndexSpecSchema.safeParse(spec)
  if (!parsed.success) {
    problems.push(
      ...parsed.error.issues.map(
        (issue) => `${issue.path.join('.')}: ${issue.message}`,
      ),
    )
  }
  if (problems.length > 0) throw new ContentIndexSpecError(problems)
  return spec
}
