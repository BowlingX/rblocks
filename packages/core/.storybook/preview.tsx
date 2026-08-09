/// <reference types="msw-storybook-addon/types" />
import './styles.css'
import addonPerformance from '@github-ui/storybook-addon-performance-panel'
import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import addonVitest from '@storybook/addon-vitest'
import { definePreview, type Decorator } from '@storybook/react-vite'
import { HttpResponse, http } from 'msw'
import addonMsw from 'msw-storybook-addon'
import { setupWorker } from 'msw/browser'
import addonRtl from 'storybook-addon-rtl'
import { configure } from 'storybook/test'

import { LanguageProviderBase } from '#app/intl'
import { deLocaleModule } from '#app/intl/locales/de.js'
import { enLocaleModule } from '#app/intl/locales/en.js'
import { ThemeProvider } from '#ui/theme'
import '#ui/theme/color-schemes/olive.css'
import '#ui/theme/color-schemes/mauve.css'
import '#ui/theme/color-schemes/cobalt.css'
import '#ui/theme/color-schemes/ink.css'

function assetPlaceholderSvg(id: string) {
  let hue = 0
  for (const char of id) hue = (hue * 31 + (char.codePointAt(0) ?? 0)) % 360
  const stopA = `hsl(${hue} 70% 55%)`
  const stopB = `hsl(${(hue + 60) % 360} 70% 40%)`
  const sun = `hsl(${hue} 80% 85%)`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${stopA}"/><stop offset="1" stop-color="${stopB}"/></linearGradient></defs><rect width="128" height="128" fill="url(#g)"/><circle cx="96" cy="36" r="14" fill="${sun}"/></svg>`
}

// Increase the default timeout for CI runners
configure({ asyncUtilTimeout: 5000 })

function getSystemTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

const withThemeProvider: Decorator = (Story, context) => {
  const theme = context.globals['theme'] || getSystemTheme()
  const colorScheme = context.globals['colorScheme'] || 'default'
  const dir = context.globals['addonRtl'] || 'ltr'
  return (
    <ThemeProvider
      direction={dir}
      theme={theme as 'light' | 'dark'}
      colorScheme={colorScheme}
    >
      <Story />
    </ThemeProvider>
  )
}

const staticLocaleModules = {
  en: enLocaleModule,
  de: deLocaleModule,
}

const withIntl: Decorator = (Story, context) => {
  const locale = (context.globals['locale'] ??
    'en') as keyof typeof staticLocaleModules
  return (
    <LanguageProviderBase
      staticModule={staticLocaleModules[locale] ?? enLocaleModule}
    >
      <Story />
    </LanguageProviderBase>
  )
}

export default definePreview({
  addons: [
    addonMsw(async () => {
      const worker = setupWorker(
        http.get('*/api/assets/:id/proxy/*', ({ params }) =>
          HttpResponse.text(assetPlaceholderSvg(String(params['id'])), {
            headers: { 'Content-Type': 'image/svg+xml' },
          }),
        ),
      )

      await worker.start({ onUnhandledRequest: 'bypass' })
      return worker
    }),
    addonA11y(),
    addonDocs(),
    addonRtl(),
    addonVitest(),
    addonPerformance(),
  ],
  decorators: [withIntl, withThemeProvider],
  tags: ['autodocs'],
  globalTypes: {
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
    colorScheme: {
      description: 'Color scheme for components',
      defaultValue: 'default',
      toolbar: {
        title: 'Colors (default)',
        icon: 'category',
        items: [
          { value: 'default', title: 'Default (lime)' },
          { value: 'cobalt', title: 'Cobalt' },
          { value: 'ink', title: 'Ink' },
          { value: 'olive', title: 'Olive' },
          { value: 'mauve', title: 'Mauve' },
        ],
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    layout: 'centered',
    controls: {
      matchers: {
        color: /(background|color)$/iu,
        date: /Date$/iu,
      },
    },
    backgrounds: { disable: true },
    a11y: {
      test: 'error',
      // base-ui's popover/menu/combobox focus guards are aria-hidden +
      // focusable by design; axe's aria-hidden-focus is a known false-positive
      // for focus-trap guards.
      config: { rules: [{ id: 'aria-hidden-focus', enabled: false }] },
    },
  },
})
