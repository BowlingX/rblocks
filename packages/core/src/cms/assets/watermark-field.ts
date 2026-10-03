import type { IntlShape } from 'react-intl'

import * as z from 'zod'

import { anchor } from '#fields/asset/anchor.js'
import { field } from '#schema'

import type { AssetWatermarkOptions } from './watermark.js'

import { type Anchor, toAnchor } from './anchor.js'
import { messages } from './watermark-field.lang.js'

export type WatermarkFormValue =
  | { show: true; position?: Anchor }
  | { show: false }

/** The "Watermark" group: a switch that reveals the position picker. `options.position` is what the picker shows while none is picked. */
export function watermarkField(
  intl: IntlShape,
  options: AssetWatermarkOptions,
) {
  return field.discriminatedUnion(
    'show',
    [
      field.object({
        show: z.literal(true),
        position: anchor(
          { label: intl.formatMessage(messages.positionLabel) },
          { allowed: options.positions, inherited: options.position },
        ),
      }),
      z.object({ show: z.literal(false) }),
    ],
    {
      label: intl.formatMessage(messages.title),
      discriminatorLabel: intl.formatMessage(messages.showLabel),
    },
  )
}

export function toWatermarkFormValue(
  show: boolean,
  position: Anchor | null | undefined,
): WatermarkFormValue {
  return show ? { show, position: position ?? undefined } : { show }
}

export function fromWatermarkFormValue(value: unknown) {
  const { show, position } = (value ?? {}) as Record<string, unknown>
  return {
    show: show === true,
    position: show === true ? toAnchor(position) : null,
  }
}
