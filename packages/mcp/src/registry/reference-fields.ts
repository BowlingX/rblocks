import type {
  CMSFieldMetaWithControl,
  ExternalFieldMeta,
  FieldPathScope,
} from '@rblocks/core/schema/meta'

import {
  ASSET_CONTROL_NAME,
  ASSET_LIST_CONTROL_NAME,
  LINK_CONTROL_NAME,
  LINK_LIST_CONTROL_NAME,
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
  /** Set when the field sits in one branch of a union. */
  scope?: FieldPathScope
  /** Set when an image in this asset field may override asset metadata through `metadata`. */
  overridable?: OverridableConstraint
}

const BY_CONTROL: Record<
  string,
  Pick<ReferenceFieldConstraint, 'kind' | 'multiple'>
> = {
  [ASSET_CONTROL_NAME]: { kind: 'asset', multiple: false },
  [ASSET_LIST_CONTROL_NAME]: { kind: 'asset', multiple: true },
  [LINK_CONTROL_NAME]: { kind: 'link', multiple: false },
  [LINK_LIST_CONTROL_NAME]: { kind: 'link', multiple: true },
}

/** Recognised by the control the project bound to the field, not by a value carrying a marker key. */
export function collectReferenceFields(schema: z.ZodType) {
  return collectFieldPaths(schema, (visit) => {
    const meta = getFieldMeta(visit.schema) as
      | CMSFieldMetaWithControl
      | undefined
    const control = meta?.control?.name
    const match = control ? BY_CONTROL[control] : undefined
    if (!match) return null
    return {
      path: visit.path.join('.'),
      ...match,
      ...(visit.scope ? { scope: visit.scope } : {}),
      ...overridableConstraint((meta as Partial<ExternalFieldMeta>).overrides),
    }
  })
}
