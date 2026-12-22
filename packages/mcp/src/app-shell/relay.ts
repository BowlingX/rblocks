import type { UiMethods } from './protocol.js'

export interface RelayEnv {
  self: Window
  parent: Window
  document: Document
}

export interface RelayConfig {
  appUrl: string
  appOrigin: string
  watchdogMs: number
  methods: UiMethods
  protocolVersion: string
  version: string
}

interface RpcMessage {
  jsonrpc: '2.0'
  id?: number | string
  method?: string
  params?: Record<string, unknown>
  result?: unknown
}

interface Card {
  title: string
  editorUrl?: string
}

interface RelayState {
  phase: 'booting' | 'relaying' | 'blocked'
  frame: HTMLIFrameElement | null
  requestId: number
  initializeId: number
  displayModeId: number | string | null
  inlineHeight: string
  fullscreen: boolean
  watchdog: number
}

type Transport = ReturnType<typeof createTransport>
type CardView = ReturnType<typeof createCardView>

interface RelayCtx {
  env: RelayEnv
  config: RelayConfig
  state: RelayState
}

function createTransport({ env, config, state }: RelayCtx) {
  function send(message: Omit<RpcMessage, 'jsonrpc'>) {
    env.parent.postMessage({ jsonrpc: '2.0', ...message }, '*')
  }

  return {
    send,
    isRpc: (data: unknown): data is RpcMessage =>
      typeof data === 'object' &&
      data !== null &&
      (data as RpcMessage).jsonrpc === '2.0',
    request(method: string, params: Record<string, unknown>) {
      state.requestId += 1
      send({ id: state.requestId, method, params })
      return state.requestId
    },
    fromHost: (event: MessageEvent) => event.source === env.parent,
    // A host sandbox without allow-same-origin leaves the app with an opaque origin; the source check still holds.
    fromApp: (event: MessageEvent) =>
      state.frame !== null &&
      event.source === state.frame.contentWindow &&
      (event.origin === config.appOrigin || event.origin === 'null'),
  }
}

function cardOf(params: Record<string, unknown> | undefined): Card | null {
  if (!params) return null
  const target = params['structuredContent'] as
    | Partial<Card & { name: string }>
    | undefined
  if (typeof target?.name === 'string') {
    return {
      title: target.name,
      ...(target.editorUrl && { editorUrl: target.editorUrl }),
    }
  }
  if (!params['isError']) return null
  const blocks = Array.isArray(params['content'])
    ? (params['content'] as { type?: string; text?: string }[])
    : []
  return {
    title:
      blocks.find((block) => block.type === 'text')?.text ??
      'The preview could not be rendered.',
  }
}

function createCardView({ env, config, rpc }: RelayCtx & { rpc: Transport }) {
  function element(tag: string, className: string, text: string) {
    const node = env.document.createElement(tag)
    node.className = className
    node.textContent = text
    return node
  }

  return function renderCard(card: Card) {
    const root = element('div', 'card', '')
    root.append(element('p', 'title', card.title))
    root.append(
      element('p', 'hint', 'This host cannot embed the preview here.'),
    )
    if (card.editorUrl) {
      const url = card.editorUrl
      const button = element('button', 'open', 'Open preview')
      button.addEventListener('click', () => {
        rpc.request(config.methods.openLink, { url })
      })
      root.append(button)
    }
    const body = env.document.body
    body.replaceChildren(root)
    rpc.send({
      method: config.methods.sizeChanged,
      params: { width: body.clientWidth, height: body.scrollHeight },
    })
  }
}

function createCaptureRefusal({ config, rpc }: RelayCtx & { rpc: Transport }) {
  return function refuseCapture(params: RpcMessage['params']) {
    const target = params?.['structuredContent'] as
      | { capture?: { id?: unknown } }
      | undefined
    const captureId = target?.capture?.id
    if (typeof captureId !== 'string') return
    rpc.request(config.methods.callTool, {
      name: 'submit_preview_screenshot',
      arguments: {
        captureId,
        error:
          'This host blocks the embedded preview frame, so it cannot capture screenshots. Calling again will not help.',
      },
    })
  }
}

function createBlockedMode({
  env,
  config,
  state,
  rpc,
  renderCard,
}: RelayCtx & { rpc: Transport; renderCard: CardView }) {
  const methods = config.methods
  const refuseCapture = createCaptureRefusal({ env, config, state, rpc })

  function enterBlocked() {
    if (state.phase !== 'booting') return
    state.phase = 'blocked'
    env.self.clearTimeout(state.watchdog)
    state.frame?.remove()
    state.frame = null
    state.initializeId = rpc.request(methods.initialize, {
      protocolVersion: config.protocolVersion,
      appInfo: { name: 'rblocks-preview-shell', version: config.version },
      appCapabilities: {},
    })
  }

  function takeInitializeReply(message: RpcMessage) {
    if (state.initializeId === 0 || message.id !== state.initializeId) {
      return false
    }
    if (message.method !== undefined) return false
    state.initializeId = 0
    if ('result' in message) rpc.send({ method: methods.initialized })
    else renderCard({ title: 'This host could not start the preview.' })
    return true
  }

  function handleBlocked(message: RpcMessage) {
    if (takeInitializeReply(message)) return
    if (message.method === methods.toolResult) {
      const card = cardOf(message.params)
      if (card) renderCard(card)
      refuseCapture(message.params)
      return
    }
    const answers =
      message.method === methods.ping || message.method === methods.teardown
    if (answers && message.id !== undefined) {
      rpc.send({ id: message.id, result: {} })
    }
  }

  return {
    enterBlocked,
    handleBlocked,
    armWatchdog() {
      if (state.watchdog !== 0) env.self.clearTimeout(state.watchdog)
      state.watchdog = env.self.setTimeout(enterBlocked, config.watchdogMs)
    },
  }
}

function createSizing({ env, config, state }: RelayCtx) {
  // Hosts such as ChatGPT size the frame from this document's height, not from the notification.
  function applyShellHeight() {
    env.document.body.style.height = state.fullscreen
      ? '100vh'
      : state.inlineHeight
  }

  function displayModeOf(message: RpcMessage) {
    if (message.method === config.methods.hostContextChanged) {
      return message.params?.['displayMode']
    }
    if (message.id === state.displayModeId) {
      state.displayModeId = null
      return (message.result as { mode?: unknown } | undefined)?.mode
    }
    return null
  }

  return {
    followDisplayMode(message: RpcMessage) {
      const mode = displayModeOf(message)
      if (typeof mode !== 'string') return
      state.fullscreen = mode === 'fullscreen'
      applyShellHeight()
    },
    // A size reported while fullscreen describes the host's frame, not the inline one.
    adoptAppSize(message: RpcMessage) {
      if (state.fullscreen) return
      const height = message.params?.['height']
      if (typeof height !== 'number') return
      state.inlineHeight = `${height}px`
      applyShellHeight()
    },
  }
}

function createRouter({
  env,
  config,
  state,
  rpc,
  blocked,
  sizing,
}: RelayCtx & {
  rpc: Transport
  blocked: ReturnType<typeof createBlockedMode>
  sizing: ReturnType<typeof createSizing>
}) {
  const methods = config.methods

  function onHostMessage(message: RpcMessage) {
    if (state.phase === 'blocked') {
      blocked.handleBlocked(message)
      return
    }
    sizing.followDisplayMode(message)
    state.frame?.contentWindow?.postMessage(message, config.appOrigin)
  }

  function onAppMessage(message: RpcMessage) {
    if (state.phase === 'booting') {
      state.phase = 'relaying'
      env.self.clearTimeout(state.watchdog)
    }
    if (state.phase !== 'relaying') return
    if (message.method === methods.sizeChanged) sizing.adoptAppSize(message)
    if (
      message.method === methods.requestDisplayMode &&
      message.id !== undefined
    ) {
      state.displayModeId = message.id
    }
    env.parent.postMessage(message, '*')
  }

  return function onMessage(event: MessageEvent) {
    if (!rpc.isRpc(event.data)) return
    if (rpc.fromHost(event)) onHostMessage(event.data)
    else if (rpc.fromApp(event)) onAppMessage(event.data)
  }
}

/** Runs inside the MCP Apps sandbox; `RELAY_SOURCE` ships it with its helpers as top-level bindings. */
export function installRelay(env: RelayEnv, config: RelayConfig) {
  const state: RelayState = {
    phase: 'booting',
    frame: null,
    requestId: 0,
    initializeId: 0,
    displayModeId: null,
    inlineHeight: '',
    fullscreen: false,
    watchdog: 0,
  }
  const ctx = { env, config, state }
  const rpc = createTransport(ctx)
  const blocked = createBlockedMode({
    ...ctx,
    rpc,
    renderCard: createCardView({ ...ctx, rpc }),
  })
  const sizing = createSizing(ctx)

  env.document.addEventListener('securitypolicyviolation', (event) => {
    const directive = event.violatedDirective
    if (
      directive.startsWith('frame-src') ||
      directive.startsWith('child-src')
    ) {
      blocked.enterBlocked()
    }
  })
  env.self.addEventListener(
    'message',
    createRouter({ ...ctx, rpc, blocked, sizing }),
  )
  // oxlint-disable-next-line react/iframe-missing-sandbox -- the sandbox is set below via setAttribute; the DOMTokenList property is read-only
  const frame = env.document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms')
  frame.src = config.appUrl
  // A slow page gets the whole watchdog again once it has loaded; a blocked one never loads.
  frame.addEventListener('load', () => {
    if (state.phase === 'booting') blocked.armWatchdog()
  })
  state.frame = frame
  env.document.body.append(frame)
  blocked.armWatchdog()
}

/** The relay as script source: each function becomes a top-level binding, so the serialised helpers reach each other by name. */
export const RELAY_SOURCE = [
  createTransport,
  cardOf,
  createCardView,
  createCaptureRefusal,
  createBlockedMode,
  createSizing,
  createRouter,
  installRelay,
]
  .map((fn) => `const ${fn.name} = ${String(fn)};`)
  .join('\n')
