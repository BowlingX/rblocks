import type { ReactNode } from 'react'

import { act, renderHook } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it, vi } from 'vitest'

import { useConfirmAction } from './use-kind-confirm.js'

const COPY = {
  title: { id: 'confirm.title', defaultMessage: 'Delete {name}?' },
  action: { id: 'confirm.action', defaultMessage: 'Delete' },
}

const wrapper = ({ children }: { children: ReactNode }) => (
  <IntlProvider locale="en">{children}</IntlProvider>
)

describe('useConfirmAction', () => {
  it('keeps the resolved title while closing after the action removed the item', async () => {
    const names = new Map([['a', 'Alpha']])
    const { result } = renderHook(
      () =>
        useConfirmAction<string>(
          COPY,
          async (id) => {
            names.delete(id)
          },
          (id) => ({ name: names.get(id) }),
        ),
      { wrapper },
    )

    act(() => result.current.request('a'))
    expect(result.current.dialog.title).toBe('Delete Alpha?')

    await act(() => result.current.dialog.onConfirm())
    expect(result.current.dialog.open).toBe(false)
    expect(result.current.dialog.title).toBe('Delete Alpha?')

    act(() => result.current.dialog.onOpenChangeComplete(false))
    expect(result.current.dialog.title).toBe('')
  })

  it('opens the follow-up once closed and leaves focus to it', async () => {
    const followUp = vi.fn()
    const { result } = renderHook(
      () =>
        useConfirmAction<string>(
          COPY,
          async () => followUp,
          () => ({ name: 'Alpha' }),
        ),
      { wrapper },
    )

    act(() => result.current.request('a'))
    await act(() => result.current.dialog.onConfirm())
    expect(result.current.dialog.finalFocus).toBe(false)
    expect(followUp).not.toHaveBeenCalled()

    act(() => result.current.dialog.onOpenChangeComplete(false))
    expect(followUp).toHaveBeenCalledOnce()
  })
})
