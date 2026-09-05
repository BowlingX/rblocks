import { installEditorServiceWorker } from '@rblocks/core/pwa/sw'
import { describe, expect, it, vi } from 'vitest'

import { installServiceWorker } from './index.js'

vi.mock('@rblocks/core/pwa/sw', () => ({ installEditorServiceWorker: vi.fn() }))

describe('installServiceWorker', () => {
  it('installs the editor worker for the rblocks editor path', () => {
    installServiceWorker({
      precacheEntries: ['/rblocks/editor/icon.png'],
    })
    expect(installEditorServiceWorker).toHaveBeenCalledWith({
      editorPath: '/rblocks/editor',
      staticAssetPattern: /^\/_next\/static\//u,
      precacheEntries: ['/rblocks/editor/icon.png'],
    })
  })
})
