import { expect, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  createNativePeer,
  POINTER_CONFIGURATION,
} from '#__fixtures__/native-peer.js'
import { DocumentStatusReporter } from '#surfaces/document-status.jsx'
import { IN_MEMORY_SESSION, NO_HISTORY } from '#surfaces/session-status.js'

import { Configured, useBridge } from './bridge-context.js'
import { BridgeSession } from './bridge-session.js'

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

/** Says hello with the protocol, capabilities, presets and locales, reports once native answered, renders what needs the configuration then and follows later configurations. */
export const Handshake = meta.story({
  beforeEach: () => {
    peer = createNativePeer({ input: 'touch' })
  },
  render: () => (
    <BridgeSession transport={peer.transport} surface="canvas">
      <Configured>
        <ConfigurationProbe />
      </Configured>
      <DocumentStatusReporter
        session={IN_MEMORY_SESSION}
        history={NO_HISTORY}
      />
    </BridgeSession>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() =>
      expect(canvas.getByTestId('configuration')).toHaveTextContent(
        'touch editable',
      ),
    )
    expect(peer.last('hello')).toMatchObject({
      surface: 'canvas',
      capabilities: ['canvas', 'outline', 'richtext', 'inspector', 'presence'],
      presets: [
        { viewport: 'desktop', width: 1024, height: 768 },
        { viewport: 'tablet', width: 768, height: 1024 },
        { viewport: 'mobile', width: 375, height: 812 },
      ],
      locales: ['en', 'de'],
    })
    await waitFor(() =>
      expect(peer.last('document.status')).toEqual({
        ...IN_MEMORY_SESSION,
        history: NO_HISTORY,
      }),
    )
    await peer.client.request('configure', {
      ...POINTER_CONFIGURATION,
      readOnly: true,
    })
    await waitFor(() =>
      expect(canvas.getByTestId('configuration')).toHaveTextContent(
        'pointer read-only',
      ),
    )
  },
})
