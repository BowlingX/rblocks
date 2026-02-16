// TODO: Check what color like strings we should allow
export type ColorLikeValue =
  | `#${string}`
  | `rgb(${string})`
  | `rgba(${string})`
  | `hsl(${string})`
  | `hsla(${string})`
  | `var(${string})`
  | 'transparent'
  | 'currentColor'
  | 'inherit'

export type SwatchColor =
  | `#${string}`
  | `rgb(${string})`
  | `rgba(${string})`
  | `hsl(${string})`
  | `hsla(${string})`
  | 'transparent'

export const TRANSPARENT_HEX = '#00000000'

export interface ColorPreset<Value extends string = ColorLikeValue> {
  readonly value: Value
  readonly label: string
  /** Fallback color for the swatch when the value can't be visually resolved (e.g. `currentColor`, `inherit`, or variables without a fallback) */
  readonly swatch?: SwatchColor
}

export type ExtractPresetValue<T> = T extends ColorPreset<infer V> ? V : never

export const defaultPresets: readonly ColorPreset[] = [
  { value: '#000000', label: 'Black' },
  { value: '#ffffff', label: 'White' },
  { value: 'transparent', label: 'Transparent' },
  { value: '#6b7280', label: 'Gray' },
  { value: '#ef4444', label: 'Red' },
  { value: '#f97316', label: 'Orange' },
  { value: '#f59e0b', label: 'Amber' },
  { value: '#eab308', label: 'Yellow' },
  { value: '#84cc16', label: 'Lime' },
  { value: '#22c55e', label: 'Green' },
  { value: '#10b981', label: 'Emerald' },
  { value: '#14b8a6', label: 'Teal' },
  { value: '#06b6d4', label: 'Cyan' },
  { value: '#3b82f6', label: 'Blue' },
  { value: '#6366f1', label: 'Indigo' },
  { value: '#8b5cf6', label: 'Violet' },
  { value: '#a855f7', label: 'Purple' },
  { value: '#ec4899', label: 'Pink' },
  { value: '#f43f5e', label: 'Rose' },
]
