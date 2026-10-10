import type { Decorator } from '@storybook/react-vite'

import {
  type AppLocale,
  LanguageProviderBase,
  type LocaleModule,
} from '#app/intl'
import { deLocaleModule } from '#app/intl/locales/de.js'
import { enLocaleModule } from '#app/intl/locales/en.js'
import { ThemeProvider } from '#ui/theme'
import { TooltipProvider } from '#ui/tooltip'

type Messages = LocaleModule['messages']

function withMessages(module: LocaleModule, messages?: Messages): LocaleModule {
  if (!messages) return module
  return {
    ...module,
    messages: { ...module.messages, ...messages } as Messages,
  }
}

function getSystemTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

/** Theme, colour scheme and text direction follow the toolbar globals. */
export const withThemeProvider: Decorator = (Story, context) => {
  const theme = context.globals['theme'] || getSystemTheme()
  const colorScheme = context.globals['colorScheme'] || 'default'
  const dir = context.globals['addonRtl'] || 'ltr'
  return (
    <ThemeProvider
      direction={dir}
      theme={theme as 'light' | 'dark'}
      colorScheme={colorScheme}
    >
      <TooltipProvider>
        <Story />
      </TooltipProvider>
    </ThemeProvider>
  )
}

/** Synchronous intl for the toolbar locale; a package's own catalogs merge over core's. */
export function withIntl(
  messages: Partial<Record<AppLocale, Messages>> = {},
): Decorator {
  const modules: Record<AppLocale, LocaleModule> = {
    en: withMessages(enLocaleModule, messages.en),
    de: withMessages(deLocaleModule, messages.de),
  }
  return (Story, context) => {
    const locale = (context.globals['locale'] ?? 'en') as AppLocale
    return (
      <LanguageProviderBase staticModule={modules[locale] ?? modules.en}>
        <Story />
      </LanguageProviderBase>
    )
  }
}
