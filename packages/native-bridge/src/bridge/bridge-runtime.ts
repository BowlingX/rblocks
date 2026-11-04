import {
  type Configure,
  type EventType,
  nativeMessages,
  type NativeMessages,
  pageMessages,
  type PageMessages,
  type PayloadInput,
  type ReplyOutput,
  type RequestType,
} from '#protocol'
import {
  type BridgeTransport,
  createBridgeClient,
  createDispatcher,
  createFrameScheduler,
  type FrameScheduler,
  type FrameSchedulerOptions,
  type MessageHandlers,
} from '#transport'

export type Hello = PayloadInput<PageMessages, 'hello'>

type Handlers = MessageHandlers<NativeMessages>

/** The page's end of one session with the native app. */
export interface BridgeRuntime {
  readonly scheduler: FrameScheduler<PageMessages>
  /** Sends an event once native answered `hello`, reporting a failure, also of `hello`, to `onError`. */
  emit<T extends EventType<PageMessages>>(
    type: T,
    payload: PayloadInput<PageMessages, T>,
  ): void
  /** Sends a request once native answered `hello` and resolves with its reply; rejects when `hello` failed. */
  request<T extends RequestType<PageMessages>>(
    type: T,
    payload: PayloadInput<PageMessages, T>,
  ): Promise<ReplyOutput<PageMessages, T>>
  /** Reports the invalidated frame channels now, a failure to `onError`. */
  flush(): void
  /** Holds back what the page sends from now on, events, frame reports and requests, until the returned function runs; what it sent before goes out. */
  hold(): () => void
  /** Answers native's messages of these types until the returned function runs. */
  handle(handlers: Handlers): () => void
  /** Starts answering native and sends `hello`; `onConfigure` takes the reply and every later `configure`. */
  open(hello: Hello, onConfigure: (configure: Configure) => void): Promise<void>
  /** Stops answering native and every frame channel. */
  close(): void
}

export type BridgeRuntimeOptions = Pick<
  FrameSchedulerOptions<PageMessages>,
  'onError' | 'requestFrame' | 'cancelFrame'
>

function handlerTable() {
  const table: Record<string, unknown> = {}
  const add = (handlers: Handlers) => {
    const entries = Object.entries(handlers)
    for (const [type, handler] of entries) table[type] = handler
    return () => {
      for (const [type, handler] of entries) {
        if (table[type] === handler) delete table[type]
      }
    }
  }
  return { handlers: table as Handlers, add }
}

export function createBridgeRuntime(
  transport: BridgeTransport,
  { onError, ...frames }: BridgeRuntimeOptions,
): BridgeRuntime {
  const { handlers, add } = handlerTable()
  const client = createBridgeClient(pageMessages, transport)
  const {
    promise: answered,
    resolve: answer,
    reject: refuse,
  } = Promise.withResolvers<void>()
  void answered.catch(() => {})
  let held = Promise.resolve()
  const ready = async () => {
    const gate = held
    await answered
    await gate
  }
  const send: typeof client.emit = async (type, payload) => {
    await ready()
    return client.emit(type, payload)
  }
  const scheduler = createFrameScheduler<PageMessages>({
    send,
    onError,
    ...frames,
  })
  let stop: (() => void) | null = null
  return {
    scheduler,
    emit(type, payload) {
      send(type, payload).catch(onError)
    },
    async request(type, payload) {
      await ready()
      return client.request(type, payload)
    },
    flush() {
      try {
        scheduler.flush()
      } catch (error) {
        onError(error)
      }
    },
    hold() {
      const { promise, resolve } = Promise.withResolvers<void>()
      const before = held
      held = before.then(() => promise)
      return () => resolve()
    },
    handle: add,
    async open(hello, onConfigure) {
      stop ??= transport.listen(createDispatcher(nativeMessages, handlers))
      add({
        configure: (configure) => {
          onConfigure(configure)
          return {}
        },
      })
      try {
        onConfigure(await client.request('hello', hello))
        answer()
      } catch (error) {
        refuse(error)
        throw error
      }
    },
    close() {
      stop?.()
      stop = null
      scheduler.dispose()
    },
  }
}
