import { PreviewControls } from '@rblocks/core/preview/client'
import { NativePreviewControls } from '@rblocks/native-bridge/preview'
import { prerenderToNodeStream } from 'react-dom/static'
import { afterEach, expect, it, vi } from 'vitest'

import { SitePreviewControls } from './controls.js'

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, inBrowser: () => boolean) =>
    inBrowser(),
}))
vi.mock('@rblocks/core/preview/client', () => ({
  PreviewControls: vi.fn(() => null),
}))
vi.mock('@rblocks/native-bridge/preview', () => ({
  NativePreviewControls: vi.fn(() => null),
}))

const session = { context: { at: null, variants: [] }, expiresIn: 600 }
const props = {
  action: '/api/rblocks/preview',
  authUrl: 'https://auth.test/api/auth',
  session,
  position: 'top-left',
  labels: { preview: 'Vorschau' },
} as const

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

it('shows the preview toolbar in a browser', async () => {
  vi.stubGlobal('window', {})
  await prerenderToNodeStream(<SitePreviewControls {...props} />)
  expect(vi.mocked(PreviewControls).mock.calls[0]?.[0]).toEqual(props)
  expect(NativePreviewControls).not.toHaveBeenCalled()
})

it('hands the session to the native app in its web view, without the toolbar', async () => {
  vi.stubGlobal('window', { webkit: { messageHandlers: { rblocks: {} } } })
  await prerenderToNodeStream(<SitePreviewControls {...props} />)
  expect(vi.mocked(NativePreviewControls).mock.calls[0]?.[0]).toEqual({
    action: props.action,
    authUrl: props.authUrl,
    session,
  })
  expect(PreviewControls).not.toHaveBeenCalled()
})
