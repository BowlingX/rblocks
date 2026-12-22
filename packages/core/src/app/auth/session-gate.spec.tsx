import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import {
  mockUseSessionModule,
  useSessionMock,
} from './__tests__/use-session-mock.js'
import { SessionGate } from './session-gate.js'

vi.mock('./client.js', () => mockUseSessionModule)

const signedIn = (id: string | null) =>
  useSessionMock.mockReturnValue({
    data: id ? { user: { id } } : null,
    isInitialPending: false,
  })

const gate = () => <SessionGate fallback="loading">workspace</SessionGate>

afterEach(() => {
  vi.restoreAllMocks()
})

it('reloads the page before it shows a second person what the first one loaded', async () => {
  const reload = vi.fn()
  vi.spyOn(window, 'location', 'get').mockReturnValue({
    ...window.location,
    reload,
  } as unknown as Location)
  signedIn('ada')
  const { rerender } = render(gate())
  await screen.findByText('workspace')

  signedIn(null)
  rerender(gate())
  signedIn('ada')
  rerender(gate())
  expect(screen.getByText('workspace')).toBeTruthy()
  expect(reload).not.toHaveBeenCalled()

  signedIn('grace')
  rerender(gate())
  expect(screen.queryByText('workspace')).toBeNull()
  await waitFor(() => expect(reload).toHaveBeenCalledOnce())
})
