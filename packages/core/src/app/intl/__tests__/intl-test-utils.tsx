import type { PropsWithChildren, ReactElement } from 'react'

import { cleanup, render } from '@testing-library/react'
import { afterEach } from 'vitest'

import { ThemeProvider } from '#ui/theme'

import { LanguageProviderBase } from '../language-provider.js'
import { enLocaleModule } from '../locales/en.js'

afterEach(() => {
  cleanup()
})

export const IntlTestProvider = ({ children }: PropsWithChildren) => (
  <LanguageProviderBase staticModule={enLocaleModule}>
    {children}
  </LanguageProviderBase>
)

export function renderWithIntl(ui: ReactElement) {
  return render(ui, {
    wrapper: ({ children }) => (
      <IntlTestProvider>
        <ThemeProvider>{children}</ThemeProvider>
      </IntlTestProvider>
    ),
  })
}
