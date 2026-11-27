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
  type BridgeClient,
  type BridgeTransport,
  createBridgeClient,
  createDispatcher,
  createFrameScheduler,
  type EnvelopeHandler,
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
  /** Says the page mounted what handles native's messages; until then a message of a type no handler takes waits. */
  mounted(): void
  open(onConfigure: (configure: Configure) => void): () => void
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

/** Holds a message of a type no handler takes until `mounted`, as native asks once `hello` is answered and the page's handlers mount a render later. */
function heldUntilMounted(
  dispatch: EnvelopeHandler,
  handlers: Handlers,
  mounted: Promise<void>,
): EnvelopeHandler {
  return async (envelope) => {
    const type = (envelope as { type?: unknown } | null)?.type
    if (typeof type === 'string' && !Object.hasOwn(handlers, type)) {
      await mounted
    }
    return dispatch(envelope)
  }
}

interface Greeting {
  readonly client: BridgeClient<PageMessages>
  readonly hello: Hello
  readonly configure: (configure: Configure) => void
  readonly onError: (error: unknown) => void
}

function greetOnce({ client, hello, configure, onError }: Greeting) {
  const { promise: answered, resolve, reject } = Promise.withResolvers<void>()
  void answered.catch(() => {})
  let said = false
  const sayHello = async () => {
    try {
      configure(await client.request('hello', hello))
      resolve()
    } catch (error) {
      reject(error)
      onError(error)
    }
  }
  return {
    answered,
    say() {
      if (said) return
      said = true
      void sayHello()
    },
  }
}

export function createBridgeRuntime(
  transport: BridgeTransport,
  hello: Hello,
  { onError, ...frames }: BridgeRuntimeOptions,
): BridgeRuntime {
  const { handlers, add } = handlerTable()
  const { promise: mounted, resolve: mount } = Promise.withResolvers<void>()
  const dispatch = heldUntilMounted(
    createDispatcher(nativeMessages, handlers),
    handlers,
    mounted,
  )
  const client = createBridgeClient(pageMessages, transport)
  let configured: ((configure: Configure) => void) | null = null
  const configure = (value: Configure) => configured?.(value)
  const greeting = greetOnce({ client, hello, configure, onError })
  const send: typeof client.emit = async (type, payload) => {
    await greeting.answered
    return client.emit(type, payload)
  }
  const scheduler = createFrameScheduler<PageMessages>({
    send,
    onError,
    ...frames,
  })
  add({
    configure: (value) => {
      configure(value)
      return {}
    },
  })
  return {
    scheduler,
    emit(type, payload) {
      send(type, payload).catch(onError)
    },
    async request(type, payload) {
      await greeting.answered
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
    mounted: mount,
    open(onConfigure) {
      configured = onConfigure
      const stop = transport.listen(dispatch)
      greeting.say()
      return () => {
        stop()
        configured = null
      }
    },
  }
}
