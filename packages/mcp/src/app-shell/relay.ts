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

/** Serialised with `Function.prototype.toString()` into the MCP Apps sandbox, so it must not reference anything outside its body. */
export function installRelay(env: RelayEnv, config: RelayConfig) {
  const methods = config.methods
  const state = {
    phase: 'booting' as 'booting' | 'relaying' | 'blocked',
    frame: null as HTMLIFrameElement | null,
    requestId: 0,
    initializeId: 0,
    displayModeId: null as number | string | null,
    inlineHeight: '',
    fullscreen: false,
    watchdog: 0,
  }

  // oxlint-disable-next-line unicorn/consistent-function-scoping -- installRelay is serialized and must stay self-contained
  function isRpc(data: unknown): data is RpcMessage {
    return (
      typeof data === 'object' &&
      data !== null &&
      (data as RpcMessage).jsonrpc === '2.0'
    )
  }

  function send(message: Omit<RpcMessage, 'jsonrpc'>) {
    env.parent.postMessage({ jsonrpc: '2.0', ...message }, '*')
  }

  function request(method: string, params: Record<string, unknown>) {
    state.requestId += 1
    send({ id: state.requestId, method, params })
    return state.requestId
  }

  function fromHost(event: MessageEvent) {
    return event.source === env.parent
  }

  // A host sandbox without allow-same-origin leaves the app with an opaque origin; the source check still holds.
  function fromApp(event: MessageEvent) {
    return (
      state.frame !== null &&
      event.source === state.frame.contentWindow &&
      (event.origin === config.appOrigin || event.origin === 'null')
    )
  }

  function element(tag: string, className: string, text: string) {
    const node = env.document.createElement(tag)
    node.className = className
    node.textContent = text
    return node
  }

  function reportSize() {
    const body = env.document.body
    send({
      method: methods.sizeChanged,
      params: { width: body.clientWidth, height: body.scrollHeight },
    })
  }

  // oxlint-disable-next-line unicorn/consistent-function-scoping -- serialised with the enclosing function, which must stay self-contained
  function firstText(content: unknown) {
    const blocks = Array.isArray(content)
      ? (content as { type?: string; text?: string }[])
      : []
    return blocks.find((block) => block.type === 'text')?.text
  }

  // oxlint-disable-next-line unicorn/consistent-function-scoping -- installRelay is serialized and must stay self-contained
  function targetCard(params: Record<string, unknown>): Card | null {
    const target = params['structuredContent'] as
      | Partial<Card & { name: string }>
      | undefined
    if (typeof target?.name !== 'string') return null
    return {
      title: target.name,
      ...(target.editorUrl && { editorUrl: target.editorUrl }),
    }
  }

  function errorCard(params: Record<string, unknown>): Card | null {
    if (!params['isError']) return null
    return {
      title:
        firstText(params['content']) ?? 'The preview could not be rendered.',
    }
  }

  function cardOf(params: Record<string, unknown> | undefined) {
    return params ? (targetCard(params) ?? errorCard(params)) : null
  }

  function openButton(url: string) {
    const button = element('button', 'open', 'Open preview')
    button.addEventListener('click', () => {
      request(methods.openLink, { url })
    })
    return button
  }

  function renderCard(card: Card) {
    const root = element('div', 'card', '')
    root.append(element('p', 'title', card.title))
    root.append(
      element('p', 'hint', 'This host cannot embed the preview here.'),
    )
    if (card.editorUrl) root.append(openButton(card.editorUrl))
    env.document.body.replaceChildren(root)
    reportSize()
  }

  function answer(message: RpcMessage) {
    if (message.id !== undefined) send({ id: message.id, result: {} })
  }

  function handleInitializeReply(message: RpcMessage) {
    if ('result' in message) send({ method: methods.initialized })
    else renderCard({ title: 'This host could not start the preview.' })
  }

  function isInitializeReply(message: RpcMessage) {
    return (
      state.initializeId !== 0 &&
      message.id === state.initializeId &&
      message.method === undefined
    )
  }

  function handleBlocked(message: RpcMessage) {
    if (isInitializeReply(message)) {
      state.initializeId = 0
      handleInitializeReply(message)
      return
    }
    if (message.method === methods.toolResult) {
      const card = cardOf(message.params)
      if (card) renderCard(card)
      return
    }
    if (
      message.method === methods.ping ||
      message.method === methods.teardown
    ) {
      answer(message)
    }
  }

  function armWatchdog() {
    if (state.watchdog !== 0) env.self.clearTimeout(state.watchdog)
    state.watchdog = env.self.setTimeout(enterBlocked, config.watchdogMs)
  }

  function enterBlocked() {
    if (state.phase !== 'booting') return
    state.phase = 'blocked'
    env.self.clearTimeout(state.watchdog)
    state.frame?.remove()
    state.frame = null
    state.initializeId = request(methods.initialize, {
      protocolVersion: config.protocolVersion,
      appInfo: { name: 'rblocks-preview-shell', version: config.version },
      appCapabilities: {},
    })
  }

  // Hosts such as ChatGPT size the frame from this document's height, not from the notification.
  function applyShellHeight() {
    env.document.body.style.height = state.fullscreen
      ? '100vh'
      : state.inlineHeight
  }

  function displayModeOf(message: RpcMessage) {
    if (message.method === methods.hostContextChanged) {
      return message.params?.['displayMode']
    }
    if (message.id === state.displayModeId) {
      state.displayModeId = null
      return (message.result as { mode?: unknown } | undefined)?.mode
    }
    return null
  }

  function onHostMessage(message: RpcMessage) {
    if (state.phase === 'blocked') {
      handleBlocked(message)
      return
    }
    const mode = displayModeOf(message)
    if (typeof mode === 'string') {
      state.fullscreen = mode === 'fullscreen'
      applyShellHeight()
    }
    state.frame?.contentWindow?.postMessage(message, config.appOrigin)
  }

  // A size reported while fullscreen describes the host's frame, not the inline one.
  function adoptAppSize(message: RpcMessage) {
    if (state.fullscreen) return
    const height = message.params?.['height']
    if (typeof height === 'number') {
      state.inlineHeight = `${height}px`
      applyShellHeight()
    }
  }

  function onAppMessage(message: RpcMessage) {
    if (state.phase === 'booting') {
      state.phase = 'relaying'
      env.self.clearTimeout(state.watchdog)
    }
    if (state.phase !== 'relaying') return
    if (message.method === methods.sizeChanged) adoptAppSize(message)
    if (
      message.method === methods.requestDisplayMode &&
      message.id !== undefined
    ) {
      state.displayModeId = message.id
    }
    env.parent.postMessage(message, '*')
  }

  function onMessage(event: MessageEvent) {
    if (!isRpc(event.data)) return
    if (fromHost(event)) onHostMessage(event.data)
    else if (fromApp(event)) onAppMessage(event.data)
  }

  function onViolation(event: SecurityPolicyViolationEvent) {
    const directive = event.violatedDirective
    if (
      directive.startsWith('frame-src') ||
      directive.startsWith('child-src')
    ) {
      enterBlocked()
    }
  }

  env.document.addEventListener('securitypolicyviolation', onViolation)
  env.self.addEventListener('message', onMessage)
  // oxlint-disable-next-line react/iframe-missing-sandbox -- the sandbox is set below via setAttribute; the DOMTokenList property is read-only
  const frame = env.document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms')
  frame.src = config.appUrl
  // A slow page gets the whole watchdog again once it has loaded; a blocked one never loads.
  frame.addEventListener('load', () => {
    if (state.phase === 'booting') armWatchdog()
  })
  state.frame = frame
  env.document.body.append(frame)
  armWatchdog()
}
