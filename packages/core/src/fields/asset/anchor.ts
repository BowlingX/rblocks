import type {
  AnchorControls,
  AnchorPickerOptions,
} from '#fields/controls/anchor-picker-control.jsx'
import type { BaseFieldMeta } from '#schema'

import { ANCHORS } from '#cms/assets/anchor.js'
import { createCustomField, field } from '#schema'

import { ANCHOR_CONTROL_NAME } from './control-names.js'

const anchorField = createCustomField<AnchorControls>()

/** An optional compass position, edited on a 3x3 grid. */
export function anchor(
  meta?: Omit<BaseFieldMeta, 'yjs'>,
  options?: AnchorPickerOptions,
) {
  return anchorField(field.enum({ options: ANCHORS }), {
    ...meta,
    control: { name: ANCHOR_CONTROL_NAME, options },
  }).optional()
}
