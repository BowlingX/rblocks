'use client'

import { useMemo } from 'react'

import { useIntl } from 'react-intl'

import { RadioCards, type RadioCardsProps } from '#ui/form/radio-cards'
import { Text } from '#ui/text'
import { useResolvedColorScheme, useTheme } from '#ui/theme'
import { COLOR_SCHEMES, THEMES } from '#ui/theme/color-schemes'

import layout from '../settings-layout.module.css'
import {
  colorSchemeMessages,
  messages,
  themeMessages,
} from './appearance-section.lang.js'
import styles from './appearance-section.module.css'
import { ColorSchemeSwatch } from './color-scheme-swatch.js'
import { ThemePreview } from './theme-preview.js'

function AppearanceGroup<Value extends string>({
  title,
  ...props
}: { title: string } & RadioCardsProps<Value>) {
  return (
    <div className={layout['subsection']}>
      <Text variant="heading3" className={layout['subsectionTitle']}>
        {title}
      </Text>
      <RadioCards aria-label={title} {...props} />
    </div>
  )
}

export function AppearanceSection() {
  const intl = useIntl()
  const { colorScheme, setTheme, setColorScheme } = useTheme()
  const resolvedTheme = useResolvedColorScheme()

  const themeOptions = useMemo(
    () =>
      THEMES.map((theme) => ({
        value: theme,
        label: intl.formatMessage(themeMessages[theme]),
        preview: <ThemePreview theme={theme} colorScheme={colorScheme} />,
      })),
    [intl, colorScheme],
  )

  const colorSchemeOptions = useMemo(
    () =>
      COLOR_SCHEMES.map((scheme) => ({
        value: scheme,
        label: intl.formatMessage(colorSchemeMessages[scheme]),
        preview: <ColorSchemeSwatch colorScheme={scheme} />,
      })),
    [intl],
  )

  return (
    <div className={layout['sections']}>
      <AppearanceGroup
        title={intl.formatMessage(messages.mode)}
        className={styles['modes']}
        options={themeOptions}
        value={resolvedTheme}
        onValueChange={setTheme}
      />
      <AppearanceGroup
        title={intl.formatMessage(messages.colorScheme)}
        options={colorSchemeOptions}
        value={colorScheme}
        onValueChange={setColorScheme}
      />
    </div>
  )
}
