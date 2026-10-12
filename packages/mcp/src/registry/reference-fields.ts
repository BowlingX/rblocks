import type {
  CMSFieldMetaWithControl,
  ExternalFieldMeta,
  FieldPathScope,
} from '@rblocks/core/schema/meta'

import {
  type LinkControlOptions,
  REFERENCE_CONTROLS,
} from '@rblocks/core/fields'
import { collectFieldPaths, getFieldMeta } from '@rblocks/core/schema/meta'
import * as z from 'zod'

import {
  type OverridableConstraint,
  overridableConstraint,
} from './asset-overrides.js'

export interface ReferenceFieldConstraint {
  /** Dot-separated path within the component's props; a `*` segment stands for any array index. */
  path: string
  /** `asset` takes an asset id from find_assets; `link` a page tree row id from find_documents. */
  kind: 'asset' | 'link'
  multiple: boolean
  /** Set on a link field that takes only pages of these document types. */
  documentTypes?: readonly string[]
  /** Set when the field sits in one branch of a union. */
  scope?: FieldPathScope
  /** Set when an image in this asset field may override asset metadata through `metadata`. */
  overridable?: OverridableConstraint
}

/** Recognised by the control the project bound to the field, not by a value carrying a marker key. */
export function collectReferenceFields(schema: z.ZodType) {
  return collectFieldPaths(schema, (visit) => {
    const meta = getFieldMeta(visit.schema) as
      | CMSFieldMetaWithControl
      | undefined
    const control = meta?.control?.name
    const match = control ? REFERENCE_CONTROLS.get(control) : undefined
    if (!match || match.kind === 'item') return null
    const { documentTypes } = (meta?.control?.options ??
      {}) as LinkControlOptions
    return {
      path: visit.path.join('.'),
      kind: match.kind,
      multiple: match.multiple,
      ...(documentTypes ? { documentTypes } : {}),
      ...(visit.scope ? { scope: visit.scope } : {}),
      ...overridableConstraint((meta as Partial<ExternalFieldMeta>).overrides),
    }
  })
}
