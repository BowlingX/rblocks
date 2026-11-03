import type { ReactNode } from 'react'

import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import './locales/de.js'
import './locales/en.js'
import { useLanguage } from './language-provider.js'
import { LanguageProvider } from './session-language-provider.js'

const STORAGE_KEY = 'rblocks.locale'

let user: { locale: string; timezone: string } | null = null

vi.mock('#app/auth/client.jsx', () => ({
  useSession: () => ({ data: user ? { user } : null }),
}))

async function renderAsync(ui: ReactNode) {
  let result: ReturnType<typeof render> | undefined
  await act(async () => {
    result = render(ui)
  })
  return result!
}

function Probe() {
  const { locale, timeZone } = useLanguage()
  return (
    <output>
      {locale} {timeZone}
    </output>
  )
}

afterEach(() => {
  cleanup()
  user = null
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})

it("follows the account's language and time zone and remembers the language", async () => {
  user = { locale: 'de', timezone: 'America/Sao_Paulo' }
  await renderAsync(
    <LanguageProvider>
      <Probe />
    </LanguageProvider>,
  )
  expect(await screen.findByText('de America/Sao_Paulo')).toBeInTheDocument()
  expect(window.localStorage.getItem(STORAGE_KEY)).toBe('de')
})

it("renders the sign-in page in the request's ui_locales without saving it", async () => {
  window.history.replaceState(null, '', '/?client_id=app&ui_locales=fr%20de-AT')
  await renderAsync(
    <LanguageProvider>
      <Probe />
    </LanguageProvider>,
  )
  expect(await screen.findByText(/^de /u)).toBeInTheDocument()
  expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
})

it("follows an external language over the account's and never saves it", async () => {
  user = { locale: 'en', timezone: 'Europe/London' }
  window.localStorage.setItem(STORAGE_KEY, 'en')
  const { rerender } = await renderAsync(
    <LanguageProvider language={{ locale: 'de', timeZone: 'Asia/Tokyo' }}>
      <Probe />
    </LanguageProvider>,
  )
  expect(await screen.findByText('de Asia/Tokyo')).toBeInTheDocument()
  await act(async () => {
    rerender(
      <LanguageProvider language={{ locale: 'en', timeZone: 'America/Denver' }}>
        <Probe />
      </LanguageProvider>,
    )
  })
  expect(await screen.findByText('en America/Denver')).toBeInTheDocument()
  expect(window.localStorage.getItem(STORAGE_KEY)).toBe('en')
})

it("ignores the account's language while the external one is not known yet", async () => {
  user = { locale: 'de', timezone: 'Pacific/Chatham' }
  await renderAsync(
    <LanguageProvider language={{ locale: null, timeZone: null }}>
      <Probe />
    </LanguageProvider>,
  )
  expect(await screen.findByText(/^en /u)).toBeInTheDocument()
  expect(screen.queryByText(/Chatham/u)).not.toBeInTheDocument()
  expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
})
