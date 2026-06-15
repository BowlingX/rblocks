import { vi } from 'vitest'

export const useSessionMock = vi.fn()

export const mockUseSessionModule = {
  useSession: () => useSessionMock(),
}

export function setSessionToken(token: string | null) {
  useSessionMock.mockReturnValue({
    data: token ? { session: { token } } : null,
  })
}
