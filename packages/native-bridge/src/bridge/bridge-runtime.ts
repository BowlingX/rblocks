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
  type RouteOpen,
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
  /** Says the page mounted what handles native's messages, until the returned function runs. A message of a type no handler takes waits for it after `hello` and after `routeOpened`. */
  mounted(): () => void
  /** Says native asked for another route; what waits belongs to the one before and goes through now. */
  routeOpening(): void
  /** Posts `route.opened`; what native sends once it took that belongs to `route` and waits until its handlers mounted. */
  routeOpened(route: RouteOpen): void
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

function mountGate() {
  const mounts = new Set<symbol>()
  let waiting: PromiseWithResolvers<void> | null = Promise.withResolvers<void>()
  let route = 0
  const release = () => {
    waiting?.resolve()
    waiting = null
  }
  return {
    whenMounted: () => waiting?.promise,
    mounted() {
      const mount = Symbol('mount')
      mounts.add(mount)
      release()
      return () => {
        mounts.delete(mount)
      }
    },
    routeOpening() {
      route += 1
      release()
    },
    async routeOpened(taken: Promise<void>) {
      const opened = route
      await taken
      if (opened === route && mounts.size === 0) {
        waiting ??= Promise.withResolvers<void>()
      }
    },
  }
}

/** Holds a message of a type no handler takes while the gate waits, as native asks once `hello` is answered or it took `route.opened`, and the page's handlers mount later. */
function heldUntilMounted(
  dispatch: EnvelopeHandler,
  handlers: Handlers,
  whenMounted: () => Promise<void> | undefined,
): EnvelopeHandler {
  return async (envelope) => {
    const type = (envelope as { type?: unknown } | null)?.type
    if (typeof type === 'string' && !Object.hasOwn(handlers, type)) {
      await whenMounted()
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
  const gate = mountGate()
  const dispatch = heldUntilMounted(
    createDispatcher(nativeMessages, handlers),
    handlers,
    gate.whenMounted,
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
    mounted: gate.mounted,
    routeOpening: gate.routeOpening,
    routeOpened(route) {
      gate.routeOpened(send('route.opened', route)).catch(onError)
    },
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
