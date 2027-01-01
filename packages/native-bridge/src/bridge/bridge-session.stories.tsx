import { type ReactNode, Suspense, use, useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  createNativePeer,
  POINTER_CONFIGURATION,
} from '#__fixtures__/native-peer.js'
import { inStrictMode } from '#__fixtures__/strict-mode.jsx'
import { DocumentStatusReporter } from '#surfaces/document-status.jsx'
import {
  FAILED_SESSION,
  IN_MEMORY_SESSION,
  NO_HISTORY,
} from '#surfaces/session-status.js'

import {
  Configured,
  useBridge,
  useBridgeConfiguration,
} from './bridge-context.js'
import { type Hello } from './bridge-runtime.js'
import { BridgeSession } from './bridge-session.js'
import { useBridgeHandlers } from './use-bridge-hooks.js'

function ConfigurationProbe() {
  const { configure } = useBridge()
  return (
    <output data-testid="configuration">
      {configure.input} {configure.readOnly ? 'read-only' : 'editable'}
    </output>
  )
}

const meta = preview.meta({ title: 'Bridge/BridgeSession' })

let peer = createNativePeer()

const renderHandshake = () => (
  <BridgeSession transport={peer.transport} surface="canvas">
    <Configured>
      <ConfigurationProbe />
    </Configured>
    <DocumentStatusReporter session={IN_MEMORY_SESSION} history={NO_HISTORY} />
  </BridgeSession>
)

const touchPeer = () => {
  peer = createNativePeer({ input: 'touch' })
}

const configurationOf = (canvasElement: HTMLElement) =>
  within(canvasElement).getByTestId('configuration')

async function playHandshake(canvasElement: HTMLElement) {
  await waitFor(() =>
    expect(configurationOf(canvasElement)).toHaveTextContent('touch editable'),
  )
  await waitFor(() =>
    expect(peer.all('document.status')).toEqual([
      { ...IN_MEMORY_SESSION, history: NO_HISTORY },
    ]),
  )
  expect(peer.all('hello')).toHaveLength(1)
  await peer.client.request('configure', {
    ...POINTER_CONFIGURATION,
    readOnly: true,
  })
  await waitFor(() =>
    expect(configurationOf(canvasElement)).toHaveTextContent(
      'pointer read-only',
    ),
  )
}

/** Says hello with the protocol, capabilities, presets and locales, reports once native answered, renders what needs the configuration then and follows later configurations. */
export const Handshake = meta.story({
  beforeEach: touchPeer,
  render: renderHandshake,
  play: async ({ canvasElement }) => {
    await playHandshake(canvasElement)
    expect(peer.last('hello')).toMatchObject({
      surface: 'canvas',
      capabilities: [
        'canvas',
        'outline',
        'inspector',
        'richtext',
        'presence',
        'pointers',
        'camera',
        'pageScroll',
        'backdropFilters',
      ],
      presets: [
        { viewport: 'desktop', width: 1024, height: 768 },
        { viewport: 'tablet', width: 768, height: 1024 },
        { viewport: 'mobile', width: 375, height: 812 },
      ],
      locales: ['en', 'de'],
    })
  },
})

/** Says `hello` once in `StrictMode` too. */
export const HandshakeInStrictMode = meta.story({
  beforeEach: touchPeer,
  decorators: [inStrictMode],
  render: renderHandshake,
  play: ({ canvasElement }) => playHandshake(canvasElement),
})

const DESCRIBED_SITE = {
  revision: null,
  locale: 'en',
  collections: [],
  documentTypes: [],
  assetMetadata: false,
  preview: false,
}

const SITE_HANDLERS = { 'site.describe': () => DESCRIBED_SITE }

let loading = Promise.withResolvers<void>()

function LoadsLater({ children }: { children: ReactNode }) {
  use(loading.promise)
  return children
}

function SiteHandlers() {
  useBridgeHandlers(SITE_HANDLERS)
  return null
}

function ConfiguredMark() {
  return useBridgeConfiguration() && <output>configured</output>
}

/** Holds what native asks right after `hello` while the configured page still loads behind a Suspense boundary, and answers it through the handlers that mount with that page. */
export const HoldsRequestsWhileThePageLoads = meta.story({
  beforeEach: () => {
    peer = createNativePeer()
    loading = Promise.withResolvers<void>()
  },
  render: () => (
    <BridgeSession transport={peer.transport} surface="site">
      <ConfiguredMark />
      <Suspense fallback={null}>
        <LoadsLater>
          <Configured>
            <SiteHandlers />
          </Configured>
        </LoadsLater>
      </Suspense>
    </BridgeSession>
  ),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('configured')
    const described = peer.client.request('site.describe', {})
    await new Promise((resolve) => setTimeout(resolve, 50))
    loading.resolve()
    await expect(described).resolves.toEqual(DESCRIBED_SITE)
  },
})

/** Answers what native asks right after `hello` once the document failed, as no surface mounts its handlers then. */
export const AnswersWhatWaitsOnceTheDocumentFailed = meta.story({
  beforeEach: () => {
    peer = createNativePeer()
  },
  render: () => (
    <BridgeSession transport={peer.transport} surface="canvas">
      <ConfiguredMark />
      <DocumentStatusReporter session={FAILED_SESSION} history={NO_HISTORY} />
    </BridgeSession>
  ),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('configured')
    await expect(
      peer.client.request('site.describe', {}),
    ).rejects.toMatchObject({ code: 'unsupported' })
  },
})

function SurfaceSwitch() {
  const [surface, setSurface] = useState<Hello['surface']>('canvas')
  return (
    <BridgeSession transport={peer.transport} surface={surface}>
      <button type="button" onClick={() => setSurface('richtext')}>
        Show richtext
      </button>
    </BridgeSession>
  )
}

/** Says `hello` again when its surface changes. */
export const HelloForAnotherSurface = meta.story({
  beforeEach: touchPeer,
  render: () => <SurfaceSwitch />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(peer.all('hello')).toHaveLength(1))
    await userEvent.click(within(canvasElement).getByRole('button'))
    await waitFor(() => expect(peer.all('hello')).toHaveLength(2))
    expect(peer.last('hello')?.surface).toBe('richtext')
  },
})

/** Answers it once the server refused the document's room too, as the document never opens then. */
export const AnswersWhatWaitsOnceTheRoomIsRefused = meta.story({
  beforeEach: () => {
    peer = createNativePeer()
  },
  render: () => (
    <BridgeSession transport={peer.transport} surface="canvas">
      <ConfiguredMark />
      <DocumentStatusReporter
        session={IN_MEMORY_SESSION}
        history={NO_HISTORY}
        refused
      />
    </BridgeSession>
  ),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('configured')
    await expect(peer.client.request('history.undo', {})).rejects.toMatchObject(
      { code: 'unsupported' },
    )
  },
})
