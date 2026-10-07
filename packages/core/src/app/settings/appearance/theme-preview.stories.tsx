import preview from '#.storybook/preview'
import { COLOR_SCHEMES, THEMES } from '#ui/theme/color-schemes'

import { ColorSchemeSwatch } from './color-scheme-swatch.js'
import { ThemePreview } from './theme-preview.js'

const meta = preview.meta({
  title: 'App/Settings/Appearance/Previews',
  component: ThemePreview,
})

const grid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, 12rem)',
  gap: '1rem',
}

/** Every theme and color scheme combination of the editor chrome miniature. */
export const ThemePreviews = meta.story({
  render: () => (
    <div style={grid}>
      {COLOR_SCHEMES.flatMap((colorScheme) =>
        THEMES.map((theme) => (
          <ThemePreview
            key={`${colorScheme}-${theme}`}
            theme={theme}
            colorScheme={colorScheme}
          />
        )),
      )}
    </div>
  ),
})

/** Light and dark primary color of every color scheme. */
export const ColorSchemeSwatches = meta.story({
  render: () => (
    <div style={{ ...grid, gridTemplateColumns: 'repeat(3, auto)' }}>
      {COLOR_SCHEMES.map((colorScheme) => (
        <ColorSchemeSwatch key={colorScheme} colorScheme={colorScheme} />
      ))}
    </div>
  ),
})
