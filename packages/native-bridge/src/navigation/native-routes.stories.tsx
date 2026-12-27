import { type ReactNode, use, useEffect, useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { createNativePeer } from '#__fixtures__/native-peer.js'
import { inStrictMode } from '#__fixtures__/strict-mode.jsx'
import {
  BridgeSession,
  Configured,
  useBridgeHandlers,
  useBridgeRuntime,
  useRouteRequests,
} from '#bridge'
import { type Hello } from '#bridge/bridge-runtime.js'
import { type RouteOpen } from '#protocol'

import { NativeRoutes } from './native-routes.js'
import { type NativeRouteParams } from './route-params.js'

type Named = Pick<NativeRouteParams, 'treeRowId' | 'richtext'>

const routeName = ({ treeRowId, richtext }: Named) =>
  richtext?.fieldPath ?? treeRowId ?? 'none'

function RouteProbe({ params }: { params: NativeRouteParams }) {
  const runtime = useBridgeRuntime()
  const route = routeName(params)
  useEffect(() => {
    runtime.emit('outline.reveal', { nodeId: `${route} rendered` })
    return () => runtime.emit('outline.reveal', { nodeId: `${route} left` })
  }, [runtime, route])
  return (
    <output data-testid="route">
      {route} in {params.group}
    </output>
  )
}

function renderProbe(params: NativeRouteParams) {
  return <RouteProbe params={params} />
}

let slowRoute = Promise.withResolvers<void>()

function SlowRoute({ params }: { params: NativeRouteParams }) {
  use(slowRoute.promise)
  return <RouteProbe params={params} />
}

function BrokenRoute(): never {
  throw new Error('The route broke')
}

function renderingAt(
  treeRowId: string,
  render: (params: NativeRouteParams) => ReactNode,
) {
  return function renderRoute(params: NativeRouteParams) {
    if (params.treeRowId === treeRowId) return render(params)
    return <RouteProbe params={params} />
  }
}

const renderSlowly = renderingAt('slow', (params) => (
  <SlowRoute params={params} />
))

const renderBreaking = renderingAt('broken', () => <BrokenRoute />)

const HISTORY_HANDLERS = { 'history.undo': () => ({ ran: true }) }

function HistoryHandlers() {
  useBridgeHandlers(HISTORY_HANDLERS)
  return null
}

function LateDocument({ opensLate }: { opensLate: boolean }) {
  const [open, setOpen] = useState(!opensLate)
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}>
        Open the document
      </button>
    )
  }
  return (
    <Configured>
      <HistoryHandlers />
    </Configured>
  )
}

function renderDocument(params: NativeRouteParams) {
  return <LateDocument opensLate={params.treeRowId === 'late'} />
}

const documentRoute = (treeRowId: string): RouteOpen => ({
  treeRowId,
  kind: 'document',
  variantId: null,
  richtext: null,
})

function ToggledRoutes({ shown = false }: { shown?: boolean }) {
  const [mounted, setMounted] = useState(shown)
  return (
    <>
      <button type="button" onClick={() => setMounted(!mounted)}>
        Toggle the routes
      </button>
      {mounted && <NativeRoutes>{renderProbe}</NativeRoutes>}
    </>
  )
}

function RestartedRoutes() {
  const routes = useRouteRequests()
  return (
    <>
      <button type="button" onClick={() => routes?.close()}>
        Restart the session
      </button>
      <NativeRoutes>{renderProbe}</NativeRoutes>
    </>
  )
}

const meta = preview.meta({ title: 'Navigation/NativeRoutes' })

let peer = createNativePeer()

function startingAt(search: string) {
  return () => {
    peer = createNativePeer()
    const started = window.location.href
    const url = new URL(started)
    for (const [key, value] of new URLSearchParams(search)) {
      url.searchParams.set(key, value)
    }
    window.history.replaceState(window.history.state, '', url)
    return () => window.history.replaceState(window.history.state, '', started)
  }
}

function inSession(surface: Hello['surface'], children: ReactNode) {
  return () => (
    <BridgeSession transport={peer.transport} surface={surface} navigable>
      {children}
    </BridgeSession>
  )
}

function renderRoutes(surface: Hello['surface']) {
  return inSession(surface, <NativeRoutes>{renderProbe}</NativeRoutes>)
}

/** What the probes reported, and the routes the page said it opened, in order. */
const reports = () =>
  peer.sent().flatMap((message) => {
    if (message.type === 'outline.reveal') return [message.payload.nodeId]
    return message.type === 'route.opened'
      ? [`opened ${routeName(message.payload)}`]
      : []
  })

/** Announces navigation and opens native's routes in place: the URL takes the route's parameters and keeps the others, and `route.opened` parts what the previous route reported from what the new one reports. A canvas page refuses fields. */
export const OpensRoutesInPlace = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  render: renderRoutes('canvas'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() =>
      expect(canvas.getByTestId('route')).toHaveTextContent('n1 in g1'),
    )
    expect(peer.last('hello')?.capabilities).toContain('navigation')
    await waitFor(() => expect(reports()).toEqual(['n1 rendered']))
    await peer.client.request('route.open', {
      treeRowId: 'n2',
      kind: 'symbol',
      variantId: 'v2',
      richtext: null,
    })
    expect(canvas.getByTestId('route')).toHaveTextContent('n2 in g1')
    await waitFor(() =>
      expect(reports()).toEqual([
        'n1 rendered',
        'n1 left',
        'opened n2',
        'n2 rendered',
      ]),
    )
    const search = new URLSearchParams(window.location.search)
    expect(search.get('node')).toBe('n2')
    expect(search.get('kind')).toBe('symbol')
    expect(search.get('variant')).toBe('v2')
    expect(search.get('group')).toBe('g1')
    await expect(
      peer.client.request('route.open', {
        treeRowId: 'n2',
        kind: 'document',
        variantId: null,
        richtext: {
          target: { kind: 'node', nodeId: 'hero' },
          fieldPath: 'title',
        },
      }),
    ).rejects.toMatchObject({ code: 'rejected' })
  },
})

/** Opens the same route again from scratch, so native can count on what follows `route.opened` being the route's. */
export const OpensTheSameRouteAgain = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  render: renderRoutes('canvas'),
  play: async () => {
    await waitFor(() => expect(reports()).toEqual(['n1 rendered']))
    await peer.client.request('route.open', documentRoute('n1'))
    await waitFor(() =>
      expect(reports()).toEqual([
        'n1 rendered',
        'n1 left',
        'opened n1',
        'n1 rendered',
      ]),
    )
  },
})

/** A richtext page switches fields in place but refuses to become a canvas. */
export const KeepsItsSurface = meta.story({
  beforeEach: startingAt(
    '?node=n1&surface=richtext&target=hero&field=title&group=g1',
  ),
  render: renderRoutes('richtext'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() =>
      expect(canvas.getByTestId('route')).toHaveTextContent('title in g1'),
    )
    const route = {
      treeRowId: 'n1',
      kind: 'document',
      variantId: null,
    } as const
    await expect(
      peer.client.request('route.open', { ...route, richtext: null }),
    ).rejects.toMatchObject({ code: 'rejected' })
    await peer.client.request('route.open', {
      ...route,
      richtext: {
        target: { kind: 'node', nodeId: 'hero' },
        fieldPath: 'items.0.body',
      },
    })
    expect(canvas.getByTestId('route')).toHaveTextContent('items.0.body in g1')
    expect(new URLSearchParams(window.location.search).get('field')).toBe(
      'items.0.body',
    )
    await waitFor(() =>
      expect(reports()).toEqual([
        'title rendered',
        'title left',
        'opened items.0.body',
        'items.0.body rendered',
      ]),
    )
  },
})

const opensAsItsRoutesShow = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)
  const opening = peer.client.request('route.open', documentRoute('n2'))
  await userEvent.click(canvas.getByRole('button'))
  await opening
  expect(canvas.getByTestId('route')).toHaveTextContent('n2 in g1')
  await waitFor(() => expect(reports().at(-1)).toBe('n2 rendered'))
  expect(reports()).toContain('opened n2')
}

const waitsForItsRoutes = async (canvasElement: HTMLElement) => {
  await waitFor(() => expect(peer.last('hello')).toBeDefined())
  await opensAsItsRoutesShow(canvasElement)
}

const pressOnceRendered = async (canvasElement: HTMLElement) => {
  await waitFor(() => expect(reports()).toEqual(['n1 rendered']))
  await userEvent.click(within(canvasElement).getByRole('button'))
}

/** Holds a `route.open` that native sends right after `hello` until the routes mounted, then opens it. */
export const WaitsForItsRoutes = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  render: inSession('canvas', <ToggledRoutes />),
  play: ({ canvasElement }) => waitsForItsRoutes(canvasElement),
})

/** Opens that `route.open` once in `StrictMode` too. */
export const WaitsForItsRoutesInStrictMode = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  decorators: [inStrictMode],
  render: inSession('canvas', <ToggledRoutes />),
  play: async ({ canvasElement }) => {
    await waitsForItsRoutes(canvasElement)
    expect(peer.all('hello')).toHaveLength(1)
    expect(peer.all('route.opened')).toHaveLength(1)
  },
})

/** Opens a `route.open` that came while its routes were away as they come back. */
export const OpensWhatCameWhileAway = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  render: inSession('canvas', <ToggledRoutes shown />),
  play: async ({ canvasElement }) => {
    await pressOnceRendered(canvasElement)
    await opensAsItsRoutesShow(canvasElement)
  },
})

/** Serves a new router once the session's router ended, as Fast Refresh of `BridgeSession` does. */
export const ServesARestartedSession = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  render: inSession('canvas', <RestartedRoutes />),
  play: async ({ canvasElement }) => {
    await pressOnceRendered(canvasElement)
    await waitFor(() =>
      expect(reports()).toEqual(['n1 rendered', 'n1 left', 'n1 rendered']),
    )
    await peer.client.request('route.open', documentRoute('n2'))
    expect(within(canvasElement).getByTestId('route')).toHaveTextContent(
      'n2 in g1',
    )
  },
})

/** Drops the opening an earlier session left in the location state. */
export const ForgetsAnEarlierSession = meta.story({
  beforeEach: [
    startingAt('?node=n1&group=g1'),
    () => {
      const usr = { nativeRouteOpening: 1 }
      window.history.replaceState({ usr, key: 'earlier', idx: 0 }, '')
    },
  ],
  render: renderRoutes('canvas'),
  play: async () => {
    await waitFor(() => expect(reports()).toEqual(['n1 rendered']))
    expect(window.history.state).not.toHaveProperty('usr')
    await peer.client.request('route.open', documentRoute('n2'))
    expect(peer.all('route.opened')).toEqual([documentRoute('n2')])
  },
})

/** Reports a route that throws as a document `error` and opens the next route in its place. */
export const ReportsARouteThatThrows = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  render: inSession('canvas', <NativeRoutes>{renderBreaking}</NativeRoutes>),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => expect(reports()).toEqual(['n1 rendered']))
    await peer.client.request('route.open', documentRoute('broken'))
    await waitFor(() =>
      expect(peer.last('document.status')).toMatchObject({
        status: 'error',
        target: null,
      }),
    )
    expect(reports()).toEqual(['n1 rendered', 'n1 left', 'opened broken'])
    await peer.client.request('route.open', documentRoute('n3'))
    expect(canvas.getByTestId('route')).toHaveTextContent('n3 in g1')
    await waitFor(() =>
      expect(reports().slice(-2)).toEqual(['opened n3', 'n3 rendered']),
    )
  },
})

/** Answers a route that suspends once it rendered past its suspense: `route.opened` follows the previous route's last report but waits for the new route's content. */
export const AnswersOnceTheRouteRendered = meta.story({
  beforeEach: [
    startingAt('?node=n1&group=g1'),
    () => {
      slowRoute = Promise.withResolvers<void>()
    },
  ],
  render: inSession('canvas', <NativeRoutes>{renderSlowly}</NativeRoutes>),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => expect(reports()).toEqual(['n1 rendered']))
    let answered = false
    const opening = peer.client
      .request('route.open', documentRoute('slow'))
      .then(() => {
        answered = true
      })
    await waitFor(() => expect(reports()).toEqual(['n1 rendered', 'n1 left']))
    expect(answered).toBe(false)
    slowRoute.resolve()
    await opening
    expect(canvas.getByTestId('route')).toHaveTextContent('slow in g1')
    await waitFor(() =>
      expect(reports()).toEqual([
        'n1 rendered',
        'n1 left',
        'opened slow',
        'slow rendered',
      ]),
    )
  },
})

const undo = () => peer.client.request('history.undo', {})

const undoWhileTheDocumentOpens = async () => {
  await waitFor(() => expect(peer.last('hello')).toBeDefined())
  await expect(undo()).resolves.toEqual({ ran: true })
  await peer.client.request('route.open', documentRoute('late'))
  await waitFor(() => expect(peer.all('route.opened')).toHaveLength(1))
  await new Promise((resolve) => setTimeout(resolve, 50))
  const answer = undo()
  await new Promise((resolve) => setTimeout(resolve, 50))
  return { answer }
}

const holdsWhileTheDocumentOpens = async (canvasElement: HTMLElement) => {
  const { answer } = await undoWhileTheDocumentOpens()
  await userEvent.click(within(canvasElement).getByRole('button'))
  await expect(answer).resolves.toEqual({ ran: true })
}

/** Holds what native asks after `route.opened` while the route's document still opens, and answers it through the handlers that mount with it. */
export const HoldsRequestsWhileTheDocumentOpens = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  render: inSession('canvas', <NativeRoutes>{renderDocument}</NativeRoutes>),
  play: ({ canvasElement }) => holdsWhileTheDocumentOpens(canvasElement),
})

/** Holds and answers it in `StrictMode` too. */
export const HoldsRequestsInStrictMode = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  decorators: [inStrictMode],
  render: inSession('canvas', <NativeRoutes>{renderDocument}</NativeRoutes>),
  play: ({ canvasElement }) => holdsWhileTheDocumentOpens(canvasElement),
})

/** Answers what still waits for a route as native opens the next one, whose document it was never meant for. */
export const AnswersWhatWaitsAsTheNextRouteOpens = meta.story({
  beforeEach: startingAt('?node=n1&group=g1'),
  render: inSession('canvas', <NativeRoutes>{renderDocument}</NativeRoutes>),
  play: async () => {
    const { answer } = await undoWhileTheDocumentOpens()
    const refused = expect(answer).rejects.toMatchObject({
      code: 'unsupported',
    })
    await peer.client.request('route.open', documentRoute('n3'))
    await refused
  },
})
