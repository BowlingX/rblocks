import type { Decorator, definePreview } from '@storybook/react-vite'
import type { RequestHandler } from 'msw'

import {
  type AppLocale,
  LanguageProviderBase,
  type LocaleModule,
} from '@rblocks/core/app/intl'
// The public barrel loads locales lazily on purpose; stories need them synchronously.
import { deLocaleModule } from '@rblocks/core/internal/app/intl/locales/de.js'
import { enLocaleModule } from '@rblocks/core/internal/app/intl/locales/en.js'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { TooltipProvider } from '@rblocks/core/ui/tooltip'
import addonMsw from 'msw-storybook-addon'
import { setupWorker } from 'msw/browser'

type Messages = LocaleModule['messages']

type PreviewInput = Parameters<typeof definePreview>[0]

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

/** Replaces `navigator.clipboard` so a story can assert what was copied. */
export function stubClipboard(writeText: (text: string) => unknown) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
}

/** The msw worker every story may add handlers to through `beforeEach({ msw })`. */
export function withMsw(...handlers: RequestHandler[]) {
  return addonMsw(async () => {
    const worker = setupWorker(...handlers)
    await worker.start({ onUnhandledRequest: 'bypass', quiet: true })
    return worker
  })
}

export const storyGlobalTypes: NonNullable<PreviewInput['globalTypes']> = {
  locale: {
    description: 'Locale for components',
    defaultValue: 'en',
    toolbar: {
      title: 'Locale',
      icon: 'globe',
      items: [
        { value: 'en', title: 'English' },
        { value: 'de', title: 'Deutsch' },
      ],
      dynamicTitle: true,
    },
  },
  theme: {
    description: 'Global theme for components',
    defaultValue: 'system',
    toolbar: {
      title: 'Theme',
      icon: 'paintbrush',
      items: [
        { value: 'light', title: 'Light' },
        { value: 'dark', title: 'Dark' },
        { value: 'system', title: 'System (default)' },
      ],
      dynamicTitle: true,
    },
  },
}

export const storyParameters = {
  layout: 'centered' as const,
  controls: {
    matchers: {
      color: /(background|color)$/iu,
      date: /Date$/iu,
    },
  },
  backgrounds: { disable: true },
  a11y: {
    test: 'error' as const,
    // base-ui's popover/menu/combobox focus guards are aria-hidden +
    // focusable by design; axe's aria-hidden-focus is a known false-positive
    // for focus-trap guards.
    config: { rules: [{ id: 'aria-hidden-focus', enabled: false }] },
  },
}
