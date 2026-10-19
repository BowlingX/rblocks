export const THEMES = ['light', 'dark'] as const

export const COLOR_SCHEMES = [
  'default',
  'cobalt',
  'ember',
  'ink',
  'mauve',
  'olive',
] as const

export type ThemeName = (typeof THEMES)[number]

export type ColorSchemeName = (typeof COLOR_SCHEMES)[number]

export function isTheme(value: unknown): value is ThemeName {
  return THEMES.includes(value as ThemeName)
}

export function isColorScheme(value: unknown): value is ColorSchemeName {
  return COLOR_SCHEMES.includes(value as ColorSchemeName)
}

export interface Appearance {
  theme: ThemeName | 'system'
  colorScheme: ColorSchemeName
}

/** A saved theme and color scheme; unknown or missing values fall back to `system` and `default`. */
export function toAppearance(
  theme: string | null | undefined,
  colorScheme: string | null | undefined,
) {
  return {
    theme: isTheme(theme) ? theme : 'system',
    colorScheme: isColorScheme(colorScheme) ? colorScheme : 'default',
  } satisfies Appearance
}
