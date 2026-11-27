import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import { described, named } from './registry.js'

const colorValuesSchema = z.array(z.string())

const colorsSchema = described(
  z.array(z.string().nullable()),
  "Each value's color as rgb() or rgba(), in order; null where it depends on the element it is used on (currentColor, inherit, an undefined variable) or is no color.",
)

const resolvedColorsSchema = named(
  'ResolvedColors',
  z.strictObject({ values: colorValuesSchema, colors: colorsSchema }),
)

export const colorsPageMessages = defineMessages({
  'colors.changed': event(
    'Colors colors.resolve answered that draw differently now, e.g. after the color scheme or a stylesheet changed.',
    resolvedColorsSchema,
  ),
})

export const colorsNativeMessages = defineMessages({
  'colors.resolve': request(
    'The colors stored color values draw as on the page, such as var(--brand), for native to show them; the page reports later changes as colors.changed.',
    z.strictObject({ values: colorValuesSchema }),
    z.strictObject({ colors: colorsSchema }),
  ),
})
