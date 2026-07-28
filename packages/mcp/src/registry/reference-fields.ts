import type {
  CMSFieldMetaWithControl,
  FieldPathScope,
} from '@rblocks/core/schema/meta'

import {
  ASSET_CONTROL_NAME,
  ASSET_LIST_CONTROL_NAME,
  LINK_CONTROL_NAME,
  LINK_LIST_CONTROL_NAME,
} from '@rblocks/core/fields'
import { collectFieldPaths, getFieldMeta } from '@rblocks/core/schema/meta'
import { z } from 'zod'

export interface ReferenceFieldConstraint {
  /** Dot-separated path within the component's props; a `*` segment stands for any array index. */
  path: string
  /** `asset` takes an asset id from find_assets; `link` a page tree row id from find_documents. */
  kind: 'asset' | 'link'
  multiple: boolean
  /** Set when the field sits in one branch of a union. */
  scope?: FieldPathScope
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

/**
 * Every asset and link field a component declares, recognised by the control
 * the project bound to it rather than by a value carrying a marker key.
 */
export function collectReferenceFields(
  schema: z.ZodType,
): ReferenceFieldConstraint[] {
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
    }
  })
}
