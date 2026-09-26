import { createElement, type PropsWithChildren } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import { act, render, screen } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { afterEach, describe, expect, it } from 'vitest'

import { ThemeProvider } from '#ui/theme'

import type { PresenceAwareness } from './pointer-presence.js'

import { PresenceAvatars } from './presence-avatars.js'

type ChangeHandler = () => void

function createHarness(clientID = 1) {
  const states = new Map<number, Record<string, unknown>>()
  const handlers = new Set<ChangeHandler>()
  const awareness = {
    clientID,
    getLocalState: () => ({}),
    setLocalState: () => {},
    setLocalStateField: () => {},
    getStates: () => states,
    on: (_event: 'change', handler: ChangeHandler) => {
      handlers.add(handler)
    },
    off: (_event: 'change', handler: ChangeHandler) => {
      handlers.delete(handler)
    },
  } satisfies PresenceAwareness
  const provider = { awareness } as unknown as HocuspocusProvider

  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(
      IntlProvider,
      { locale: 'en' },
      createElement(
        ThemeProvider,
        null,
        createElement(HocuspocusRoomContext, { value: { provider } }, children),
      ),
    )

  const setRemoteState = (
    clientId: number,
    state: Record<string, unknown> | null,
  ) => {
    if (state) states.set(clientId, state)
    else states.delete(clientId)
    act(() => {
      for (const handler of handlers) handler()
    })
  }

  return { wrapper, setRemoteState }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('PresenceAvatars', () => {
  it('renders an avatar per remote participant', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<PresenceAvatars />, { wrapper })

    expect(screen.queryByRole('list')).toBeNull()

    setRemoteState(2, { user: { name: 'Ada', color: '#111111' } })
    setRemoteState(3, { user: { name: 'Grace', color: '#222222' } })

    const list = screen.getByRole('list', { name: 'Active collaborators' })
    expect(list).toBeInTheDocument()
    expect(screen.getByText('A')).toBeInTheDocument()
    expect(screen.getByText('G')).toBeInTheDocument()
  })

  it('collapses participants beyond three into an overflow chip', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<PresenceAvatars />, { wrapper })

    for (let clientId = 2; clientId <= 6; clientId += 1) {
      setRemoteState(clientId, {
        user: { name: `User ${clientId}`, color: '#111111' },
      })
    }

    expect(screen.getByText('+2')).toBeInTheDocument()
  })

  it('disappears when the last participant leaves', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<PresenceAvatars />, { wrapper })

    setRemoteState(2, { user: { name: 'Ada', color: '#111111' } })
    expect(screen.queryByRole('list')).not.toBeNull()

    setRemoteState(2, null)
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('labels an agent with the client it acts through', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<PresenceAvatars />, { wrapper })

    setRemoteState(2, {
      user: {
        name: 'Ada',
        color: '#111111',
        kind: 'agent',
        via: 'Claude Code',
      },
    })

    expect(
      screen.getByRole('button', { name: 'Ada via Claude Code' }),
    ).toBeInTheDocument()
  })

  it('labels an agent generically when no client name came through', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<PresenceAvatars />, { wrapper })

    setRemoteState(2, {
      user: { name: 'Ada', color: '#111111', kind: 'agent' },
    })

    expect(
      screen.getByRole('button', { name: 'Ada via an agent' }),
    ).toBeInTheDocument()
  })

  it('names a machine client as such, never as acting through a client', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<PresenceAvatars />, { wrapper })

    setRemoteState(2, {
      user: { name: 'Nightly importer', color: '#111111', kind: 'machine' },
    })

    expect(
      screen.getByRole('button', { name: 'Nightly importer (machine client)' }),
    ).toBeInTheDocument()
  })

  it('leaves a human participant unlabelled', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<PresenceAvatars />, { wrapper })

    setRemoteState(2, { user: { name: 'Ada', color: '#111111' } })

    expect(screen.getByRole('button', { name: 'Ada' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /via/u })).toBeNull()
  })

  it('renders nothing without a provider', () => {
    const { container } = render(<PresenceAvatars />, {
      wrapper: ({ children }: PropsWithChildren) =>
        createElement(IntlProvider, { locale: 'en' }, children),
    })
    expect(container).toBeEmptyDOMElement()
  })
})
