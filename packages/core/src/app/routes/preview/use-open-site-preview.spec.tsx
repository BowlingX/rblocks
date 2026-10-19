import type { PropsWithChildren } from 'react'

import { act, renderHook } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { beforeEach, expect, it, vi } from 'vitest'

import type { AppAuthClient } from '#app/auth/client.jsx'
import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'

import { resolveSitePreviewUrl } from './resolve-site-preview-url.js'
import { useOpenSitePreview } from './use-open-site-preview.js'

const toast = vi.hoisted(() => ({ add: vi.fn() }))

vi.mock('#app/apollo', () => ({ useEditorContentSource: () => ({}) }))
vi.mock('#app/auth/client.jsx', () => ({
  useOptionalAuthClient: () => ({}) as AppAuthClient,
}))
vi.mock('#app/workspace-config.jsx', () => ({
  useOptionalWorkspaceConfig: vi.fn(),
}))
vi.mock('#errors/use-error-message.js', () => ({
  useErrorMessage: () => String,
}))
vi.mock('#ui/toast', () => ({ useOptionalToast: () => toast }))
vi.mock('./resolve-site-preview-url.js')

const wrapper = ({ children }: PropsWithChildren) => (
  <IntlProvider locale="en">{children}</IntlProvider>
)
const target = { documentId: 'document' }
const href = 'https://site.test/page'

function reserveTab(tab: Partial<Window> | null = {}) {
  const reserved = tab && {
    opener: window,
    closed: false,
    location: { replace: vi.fn() },
    close: vi.fn(),
    ...tab,
  }
  vi.spyOn(window, 'open').mockReturnValue(reserved as Window | null)
  return reserved
}

beforeEach(() => {
  vi.restoreAllMocks()
  toast.add.mockClear()
  vi.mocked(resolveSitePreviewUrl).mockReset()
  vi.mocked(useOptionalWorkspaceConfig).mockReturnValue({
    previewUrl: 'https://site.test/api/rblocks/preview',
  } as WorkspaceConfigValue)
})

it('opens the resolved page in the tab reserved by the click, without an opener', async () => {
  const tab = reserveTab()
  vi.mocked(resolveSitePreviewUrl).mockResolvedValue(href)
  const { result } = renderHook(useOpenSitePreview, { wrapper })
  expect(result.current.enabled).toBe(true)
  await act(() => result.current.open(target, false))
  expect(window.open).toHaveBeenCalledExactlyOnceWith('about:blank', '_blank')
  expect(tab?.opener).toBeNull()
  expect(tab?.location?.replace).toHaveBeenCalledExactlyOnceWith(href)
  expect(result.current.pending).toBe(false)
})

it('asks to allow popups when no tab can be reserved', async () => {
  reserveTab(null)
  const { result } = renderHook(useOpenSitePreview, { wrapper })
  await act(() => result.current.open(target, false))
  expect(toast.add).toHaveBeenCalledExactlyOnceWith({
    title: 'Allow popups to open the site preview.',
  })
  expect(resolveSitePreviewUrl).not.toHaveBeenCalled()
})

it('closes the reserved tab and reports why the preview could not open', async () => {
  const tab = reserveTab()
  vi.mocked(resolveSitePreviewUrl).mockRejectedValue(new Error('refused'))
  const { result } = renderHook(useOpenSitePreview, { wrapper })
  await act(() => result.current.open(target, true))
  expect(tab?.close).toHaveBeenCalledOnce()
  expect(toast.add).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      type: 'error',
      title: 'Could not open preview',
      description: 'Error: refused',
    }),
  )
  expect(result.current.pending).toBe(false)
})

it('ignores clicks while opening, leaves a closed tab alone and stays off without a preview URL', async () => {
  const tab = reserveTab({ closed: true })
  let finish = (_href: string) => {}
  vi.mocked(resolveSitePreviewUrl).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  const { result, rerender } = renderHook(useOpenSitePreview, { wrapper })
  let first = Promise.resolve()
  act(() => {
    first = result.current.open(target, false)
  })
  expect(result.current.pending).toBe(true)
  await act(() => result.current.open(target, false))
  expect(window.open).toHaveBeenCalledOnce()
  finish(href)
  await act(() => first)
  expect(tab?.location?.replace).not.toHaveBeenCalled()
  vi.mocked(useOptionalWorkspaceConfig).mockReturnValue(null)
  rerender()
  expect(result.current.enabled).toBe(false)
  await act(() => result.current.open(target, false))
  expect(window.open).toHaveBeenCalledOnce()
})
