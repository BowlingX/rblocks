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
