import type {
  CMSFieldMetaWithControl,
  ExternalFieldMeta,
  UnionScope,
} from '@rblocks/core/schema/meta'

import {
  type LinkControlOptions,
  REFERENCE_CONTROLS,
} from '@rblocks/core/fields'
import {
  collectFieldPaths,
  getFieldMeta,
  unionScopeOf,
} from '@rblocks/core/schema/meta'
import * as z from 'zod'

import {
  type OverridableConstraint,
  overridableConstraint,
} from './asset-overrides.js'

export interface ReferenceFieldConstraint extends UnionScope {
  /** Dot-separated path within the component's props; a `*` segment stands for any array index. */
  path: string
  /** `asset` takes an asset id from find_assets; `link` a page tree row id from find_documents; `item` an item id from find_collection_items. */
  kind: 'asset' | 'link' | 'item'
  multiple: boolean
  /** Set on a link field limited to these document types. */
  documentTypes?: readonly string[]
  /** The collection an item field takes ids from. */
  collection?: string
  /** Set when an image in this asset field may override asset metadata through `metadata`. */
  overridable?: OverridableConstraint
}

type TargetOptions = LinkControlOptions & { collection?: string }

function targetOf(
  kind: ReferenceFieldConstraint['kind'],
  { documentTypes, collection }: TargetOptions,
) {
  if (kind === 'item') return { collection }
  return documentTypes ? { documentTypes } : {}
}

/** Recognised by the control the project bound to the field, not by a value carrying a marker key; item fields only with `items`. */
export function collectReferenceFields(
  schema: z.ZodType,
  { items = false } = {},
) {
  return collectFieldPaths(schema, (visit) => {
    const meta = getFieldMeta(visit.schema) as
      | CMSFieldMetaWithControl
      | undefined
    const control = meta?.control?.name
    const match = control ? REFERENCE_CONTROLS.get(control) : undefined
    if (!match || (match.kind === 'item' && !items)) return null
    return {
      path: visit.path.join('.'),
      kind: match.kind,
      multiple: match.multiple,
      ...targetOf(match.kind, (meta?.control?.options ?? {}) as TargetOptions),
      ...unionScopeOf(visit),
      ...overridableConstraint((meta as Partial<ExternalFieldMeta>).overrides),
    }
  })
}
