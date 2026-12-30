import { DEFAULT_FRAMES } from '@rblocks/core/viewport'

import {
  CAPABILITIES,
  type CatalogType,
  type Configure,
  nativeMessages,
  type PageMessages,
  pageMessages,
  type PayloadOutput,
  PROTOCOL_VERSION,
} from '#protocol'
import {
  createBridgeClient,
  createDispatcher,
  createMemoryChannel,
  type MessageHandlers,
} from '#transport'

type PageType = CatalogType<PageMessages>

type Sent = {
  [T in PageType]: { type: T; payload: PayloadOutput<PageMessages, T> }
}[PageType]

export const POINTER_CONFIGURATION: Configure = {
  protocol: PROTOCOL_VERSION,
  capabilities: [...CAPABILITIES],
  input: 'pointer',
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  frames: DEFAULT_FRAMES.map(({ id, width }) => ({ frameId: id, width })),
  readOnly: false,
  locale: 'en',
  accent: { light: '#007aff', dark: '#0a84ff' },
  timeZone: 'UTC',
}

/** What a touch native announces by default: everything but `camera`, as the web view scrolls the canvas on iOS. */
const TOUCH_CAPABILITIES = CAPABILITIES.filter(
  (capability) => capability !== 'camera',
)

/** The native app's end of a memory channel: answers `hello` with the capabilities both have, records what the page sends and sends native's messages. */
export function createNativePeer(configuration: Partial<Configure> = {}) {
  const channel = createMemoryChannel()
  const received: { type: string; payload: unknown }[] = []
  const answer = {
    ...POINTER_CONFIGURATION,
    ...(configuration.input === 'touch' && {
      capabilities: TOUCH_CAPABILITIES,
    }),
    ...configuration,
  }
  const replies: Record<string, unknown> = {
    'session.renew': { renewed: true },
  }
  const record = (type: string) => (payload: unknown) => {
    received.push({ type, payload })
    return replies[type]
  }
  const agreed = (hello: PayloadOutput<PageMessages, 'hello'>) => {
    received.push({ type: 'hello', payload: hello })
    const { capabilities } = answer
    return {
      ...answer,
      capabilities: capabilities.filter((name) =>
        hello.capabilities.includes(name),
      ),
    }
  }
  const handlers = {
    ...Object.fromEntries(
      Object.keys(pageMessages).map((type) => [type, record(type)]),
    ),
    hello: agreed,
  } as MessageHandlers<PageMessages>
  channel.native.listen(createDispatcher(pageMessages, handlers))
  return {
    transport: channel.page,
    client: createBridgeClient(nativeMessages, channel.native),
    /** What the peer is configured with. */
    configuration: answer,
    /** Answers later `session.renew` requests with `renewed`. */
    renewing(renewed: boolean) {
      replies['session.renew'] = { renewed }
    },
    /** Every message the page sent, oldest first. */
    sent() {
      return received as Sent[]
    },
    /** Every payload of `type` the page sent, oldest first. */
    all<T extends PageType>(type: T) {
      return received
        .filter((entry) => entry.type === type)
        .map((entry) => entry.payload as PayloadOutput<PageMessages, T>)
    },
    /** The last payload of `type` the page sent. */
    last<T extends PageType>(type: T) {
      return this.all(type).at(-1)
    },
  }
}

export type NativePeer = ReturnType<typeof createNativePeer>
