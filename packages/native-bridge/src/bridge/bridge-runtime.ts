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
  /** Answers native's messages of these types until the returned function runs. */
  handle(handlers: Handlers): () => void
  /**
   * Answers native and reports the frame channels until the returned function
   * runs. Says `hello` unless the last call said the same one already,
   * reporting a failure to `onError`. `onConfigure` takes native's answer and
   * every later `configure` while it answers.
   */
  open(hello: Hello, onConfigure: (configure: Configure) => void): () => void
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
  const send: typeof client.emit = async (type, payload) => {
    await answered
    return client.emit(type, payload)
  }
  const scheduler = createFrameScheduler<PageMessages>({
    send,
    onError,
    ...frames,
  })
  let configured: ((configure: Configure) => void) | null = null
  let said: string | null = null
  add({
    configure: (configure) => {
      configured?.(configure)
      return {}
    },
  })
  const sayHello = async (hello: Hello) => {
    try {
      const configure = await client.request('hello', hello)
      configured?.(configure)
      answer()
    } catch (error) {
      refuse(error)
      onError(error)
    }
  }
  return {
    scheduler,
    emit(type, payload) {
      send(type, payload).catch(onError)
    },
    async request(type, payload) {
      await answered
      return client.request(type, payload)
    },
    flush() {
      try {
        scheduler.flush()
      } catch (error) {
        onError(error)
      }
    },
    handle: add,
    open(hello, onConfigure) {
      const answering = (configure: Configure) => onConfigure(configure)
      configured = answering
      const stop = transport.listen(createDispatcher(nativeMessages, handlers))
      scheduler.start()
      const json = JSON.stringify(hello)
      if (json !== said) {
        said = json
        void sayHello(hello)
      }
      return () => {
        stop()
        if (configured !== answering) return
        configured = null
        scheduler.stop()
      }
    },
  }
}
