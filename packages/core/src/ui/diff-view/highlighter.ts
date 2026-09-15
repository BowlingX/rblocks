export const THEMES = { light: 'github-light', dark: 'github-dark' } as const

export const HIGHLIGHTER = {
  themes: [THEMES.light, THEMES.dark],
  langs: ['json' as const],
  preferredHighlighter: 'shiki-js' as const,
}
