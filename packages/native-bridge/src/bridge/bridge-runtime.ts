import {
  type Configure,
  type EventType,
  nativeMessages,
  type NativeMessages,
  pageMessages,
  type PageMessages,
  type PayloadInput,
} from '#protocol'
import {
  type BridgeClient,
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
  readonly client: BridgeClient<PageMessages>
  readonly scheduler: FrameScheduler<PageMessages>
  /** Sends an event, reporting a failure to `onError`. */
  emit<T extends EventType<PageMessages>>(
    type: T,
    payload: PayloadInput<PageMessages, T>,
  ): void
  /** Reports the invalidated frame channels now, a failure to `onError`. */
  flush(): void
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
  const scheduler = createFrameScheduler<PageMessages>({
    send: client.emit,
    onError,
    ...frames,
  })
  let stop: (() => void) | null = null
  return {
    client,
    scheduler,
    emit(type, payload) {
      client.emit(type, payload).catch(onError)
    },
    flush() {
      try {
        scheduler.flush()
      } catch (error) {
        onError(error)
      }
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
      onConfigure(await client.request('hello', hello))
    },
    close() {
      stop?.()
      stop = null
      scheduler.dispose()
    },
  }
}
