import type { ReactElement } from 'react'

import { cleanup, render } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { afterEach } from 'vitest'

import { ThemeProvider } from '#ui/theme'

afterEach(() => {
  cleanup()
})

export function renderWithTheme(ui: ReactElement, locale = 'en') {
  return render(ui, {
    wrapper: ({ children }) => (
      <IntlProvider locale={locale} defaultLocale="en">
        <ThemeProvider>{children}</ThemeProvider>
      </IntlProvider>
    ),
  })
}
