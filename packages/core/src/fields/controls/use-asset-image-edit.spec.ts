import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import type { AssetFieldValue } from '../asset/types.js'

import { useAssetImageEdit } from './use-asset-image-edit.js'

const atOpen: AssetFieldValue = {
  $asset: true,
  id: 'a',
  kind: 'image',
  alt: 'old alt',
  metadata: { copyright: 'old' },
}

it('keeps what a collaborator changed while the dialog was open', () => {
  const onEdited = vi.fn()
  const { result, rerender } = renderHook(
    ({ markers }) => useAssetImageEdit(markers, onEdited, { caption: true }),
    { initialProps: { markers: [atOpen] } },
  )
  act(() => result.current.open?.(0))
  const draft = { ...result.current.dialogProps.value, caption: 'mine' }

  const live = {
    ...atOpen,
    alt: 'remote alt',
    metadata: { copyright: 'remote' },
  }
  rerender({ markers: [live] })
  act(() => result.current.dialogProps.onApply(draft))

  expect(onEdited).toHaveBeenCalledExactlyOnceWith(0, {
    ...live,
    caption: 'mine',
  })
})
