import type { ColorPreset, RichTextTablesMeta } from '#schema'

/** Translucent, so they work on light and dark pages. */
const CELL_COLORS = [
  { label: 'Gray', value: 'rgb(120 120 128 / 0.18)', swatch: '#8e8e93' },
  { label: 'Brown', value: 'rgb(162 112 74 / 0.18)', swatch: '#a2845e' },
  { label: 'Orange', value: 'rgb(255 141 40 / 0.18)', swatch: '#ff8d28' },
  { label: 'Yellow', value: 'rgb(255 204 0 / 0.18)', swatch: '#ffcc00' },
  { label: 'Green', value: 'rgb(52 199 89 / 0.18)', swatch: '#34c759' },
  { label: 'Blue', value: 'rgb(0 136 255 / 0.18)', swatch: '#0088ff' },
  { label: 'Purple', value: 'rgb(175 82 222 / 0.18)', swatch: '#af52de' },
  { label: 'Pink', value: 'rgb(255 45 85 / 0.18)', swatch: '#ff2d55' },
  { label: 'Red', value: 'rgb(255 56 60 / 0.18)', swatch: '#ff383c' },
] as const satisfies readonly ColorPreset<string>[]

export function cellColors(
  tables: RichTextTablesMeta | null | undefined,
): readonly ColorPreset<string>[] {
  return tables ? (tables.colors ?? CELL_COLORS) : []
}

/** Rejects what would end the declaration, open a block or hold a string or comment. */
export function isCellColor(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 200 &&
    /^[\w\s#%.,()/+*-]+$/u.test(value) &&
    !value.includes('/*')
  )
}
