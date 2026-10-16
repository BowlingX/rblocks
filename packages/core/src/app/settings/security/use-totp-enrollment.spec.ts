import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useTotpEnrollment } from './use-totp-enrollment.js'

const enable = vi.fn()

vi.mock('#app/auth/client.jsx', () => ({
  useAuthClient: () => ({ twoFactor: { enable } }),
}))

vi.mock('#app/auth/reauth/with-fresh-session.js', () => ({
  withFreshSession: (run: () => unknown) => run(),
}))

function enrollment(secret: string) {
  return {
    data: { method: 'totp', totpURI: secret, backupCodes: [secret] },
    error: null,
  }
}

describe('useTotpEnrollment', () => {
  it('shows the credentials of the latest request when an earlier one settles last', async () => {
    const first = Promise.withResolvers<unknown>()
    const second = Promise.withResolvers<unknown>()
    enable
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const { result, rerender } = renderHook(
      ({ open }) => useTotpEnrollment(open, false),
      { initialProps: { open: true } },
    )
    rerender({ open: false })
    rerender({ open: true })

    await act(async () => second.resolve(enrollment('second')))
    await act(async () => first.resolve(enrollment('first')))

    expect(enable).toHaveBeenCalledTimes(2)
    expect(result.current.step).toMatchObject({ id: 'scan', totpURI: 'second' })
  })
})
