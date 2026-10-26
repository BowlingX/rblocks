import type { ReactNode } from 'react'

import { CombinedGraphQLErrors } from '@apollo/client'
import { Toast as BaseToast } from '@base-ui/react/toast'
import { act, renderHook } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { ErrorCode } from '#errors'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'
import { Toast } from '#ui/toast'

import { type RestoreWrite, useItemRestoreFlow } from './use-item-restore.js'

const faqs = defineCollection({
  name: 'faqs',
  titleField: 'question',
  fields: z.object({ question: field.string() }),
})

const item = { rowId: 'a', revision: 1 }

function renderFlow(write: RestoreWrite) {
  const toasts = BaseToast.createToastManager()
  const add = vi.spyOn(toasts, 'add')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale="en">
      <Toast.Provider toastManager={toasts}>{children}</Toast.Provider>
    </IntlProvider>
  )
  const { result } = renderHook(() => useItemRestoreFlow(faqs, write), {
    wrapper,
  })
  return { result, add }
}

describe('useItemRestoreFlow', () => {
  it('toasts a failed restore at once and resolves with nothing', async () => {
    const { result, add } = renderFlow(() =>
      Promise.reject(new Error('offline')),
    )

    const followUp = await act(() => result.current.tryRestore(item))

    expect(followUp).toBeUndefined()
    expect(add).toHaveBeenCalledOnce()
  })

  it('resolves with the location dialog when the parent is gone', async () => {
    const { result, add } = renderFlow(() =>
      Promise.reject(
        new CombinedGraphQLErrors({
          errors: [
            {
              message: 'gone',
              extensions: { code: ErrorCode.RestoreParentMissing },
            },
          ],
        }),
      ),
    )

    const followUp = await act(() => result.current.tryRestore(item))
    expect(result.current.locationDialog.placing).toBeNull()

    act(() => followUp?.())
    expect(result.current.locationDialog.placing?.item).toBe(item)
    expect(add).not.toHaveBeenCalled()
  })
})
