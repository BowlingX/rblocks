import { expect, it } from 'vitest'

import { type FakeElement, fakeEnv } from './__fixtures__/fake-window.js'
import { UI_METHODS, UI_PROTOCOL_VERSION } from './protocol.js'
import { type RelayEnv, installRelay } from './relay.js'

const APP_URL = 'https://app.example.com/mcp-app'
const APP_ORIGIN = 'https://app.example.com'

function boot() {
  const env = fakeEnv()
  installRelay(env as unknown as RelayEnv, {
    appUrl: APP_URL,
    appOrigin: APP_ORIGIN,
    watchdogMs: 15_000,
    methods: UI_METHODS,
    protocolVersion: UI_PROTOCOL_VERSION,
    version: '0.1.0',
  })
  const frame = env.document.body.children[0]!
  return { env, frame }
}

function rpc(message: Record<string, unknown>) {
  return { jsonrpc: '2.0', ...message }
}

function fromHost(env: ReturnType<typeof fakeEnv>, data: unknown) {
  env.self.dispatch('message', {
    data,
    source: env.parent,
    origin: 'https://host',
  })
}

function fromApp(
  env: ReturnType<typeof fakeEnv>,
  frame: FakeElement,
  data: unknown,
  origin = APP_ORIGIN,
) {
  env.self.dispatch('message', { data, source: frame.contentWindow, origin })
}

function block(env: ReturnType<typeof fakeEnv>) {
  env.document.dispatch('securitypolicyviolation', {
    violatedDirective: 'frame-src',
  })
}

it('frames the app and arms the watchdog', () => {
  const { env, frame } = boot()
  expect(frame.tagName).toBe('iframe')
  expect(frame.src).toBe(APP_URL)
  expect(env.self.timers[0]?.ms).toBe(15_000)
})

it('relays host messages down to the app origin', () => {
  const { env, frame } = boot()
  const message = rpc({ id: 1, result: {} })
  fromHost(env, message)
  expect(frame.contentWindow.posted).toEqual([
    { data: message, origin: APP_ORIGIN },
  ])
})

it('relays app messages up and disarms the watchdog', () => {
  const { env, frame } = boot()
  const message = rpc({ id: 1, method: UI_METHODS.initialize, params: {} })
  fromApp(env, frame, message)
  expect(env.parent.posted).toEqual([{ data: message, origin: '*' }])
  expect(env.self.cleared).toEqual([1])
})

it('sizes the shell to what the app reports', () => {
  const { env, frame } = boot()
  const message = rpc({
    method: UI_METHODS.sizeChanged,
    params: { width: 600, height: 480 },
  })
  fromApp(env, frame, message)
  expect(env.document.body.style.height).toBe('480px')
  expect(env.parent.posted).toEqual([{ data: message, origin: '*' }])
})

it('ignores a size reported while fullscreen, then restores the inline height', () => {
  const { env, frame } = boot()
  fromApp(
    env,
    frame,
    rpc({
      method: UI_METHODS.sizeChanged,
      params: { width: 600, height: 480 },
    }),
  )
  fromHost(
    env,
    rpc({
      method: UI_METHODS.hostContextChanged,
      params: { displayMode: 'fullscreen' },
    }),
  )
  expect(env.document.body.style.height).toBe('100vh')
  fromApp(
    env,
    frame,
    rpc({
      method: UI_METHODS.sizeChanged,
      params: { width: 600, height: 200 },
    }),
  )
  expect(env.document.body.style.height).toBe('100vh')
  fromHost(
    env,
    rpc({
      method: UI_METHODS.hostContextChanged,
      params: { displayMode: 'inline' },
    }),
  )
  expect(env.document.body.style.height).toBe('480px')
})

it('follows the display mode the host grants the app', () => {
  const { env, frame } = boot()
  fromApp(
    env,
    frame,
    rpc({
      id: 7,
      method: UI_METHODS.requestDisplayMode,
      params: { mode: 'fullscreen' },
    }),
  )
  fromHost(env, rpc({ id: 7, result: { mode: 'fullscreen' } }))
  expect(env.document.body.style.height).toBe('100vh')
  expect(env.parent.posted).toHaveLength(1)
})

it('accepts the app from an opaque origin', () => {
  const { env, frame } = boot()
  fromApp(env, frame, rpc({ id: 1, method: 'x' }), 'null')
  expect(env.parent.posted).toHaveLength(1)
})

it('gives a loaded page the whole watchdog again', () => {
  const { env, frame } = boot()
  frame.dispatch('load', {})
  expect(env.self.cleared).toEqual([1])
  expect(env.self.timers).toHaveLength(2)
  env.self.fire(2)
  expect(env.parent.posted[0]?.data).toMatchObject({
    method: UI_METHODS.initialize,
  })
})

it('drops non-JSON-RPC and foreign messages', () => {
  const { env, frame } = boot()
  fromHost(env, { type: 'auth', token: 'x' })
  fromApp(env, frame, rpc({ id: 2, method: 'x' }), 'https://evil.example')
  env.self.dispatch('message', {
    data: rpc({ id: 3, method: 'x' }),
    source: {},
    origin: APP_ORIGIN,
  })
  expect(frame.contentWindow.posted).toEqual([])
  expect(env.parent.posted).toEqual([])
})

it('falls back to a card when framing is blocked', () => {
  const { env } = boot()
  block(env)
  expect(env.document.body.children).toEqual([])
  expect(env.parent.posted[0]?.data).toEqual(
    rpc({
      id: 1,
      method: UI_METHODS.initialize,
      params: {
        protocolVersion: UI_PROTOCOL_VERSION,
        appInfo: { name: 'rblocks-preview-shell', version: '0.1.0' },
        appCapabilities: {},
      },
    }),
  )

  fromHost(env, rpc({ id: 1, result: { hostContext: {} } }))
  expect(env.parent.posted[1]?.data).toEqual(
    rpc({ method: UI_METHODS.initialized }),
  )

  fromHost(
    env,
    rpc({
      method: UI_METHODS.toolResult,
      params: {
        structuredContent: {
          name: 'Home',
          editorUrl: 'https://app.example.com/editor#/documents/r/preview',
        },
      },
    }),
  )
  const card = env.document.body.query('card')!
  expect(card.query('title')?.textContent).toBe('Home')
  expect(env.parent.posted[2]?.data).toMatchObject({
    method: UI_METHODS.sizeChanged,
    params: { width: 600, height: 120 },
  })

  card.query('open')!.click()
  expect(env.parent.posted[3]?.data).toMatchObject({
    method: UI_METHODS.openLink,
    params: { url: 'https://app.example.com/editor#/documents/r/preview' },
  })
})

it('shows the tool error when the host delivers a failed result', () => {
  const { env } = boot()
  block(env)
  fromHost(
    env,
    rpc({
      method: UI_METHODS.toolResult,
      params: {
        isError: true,
        content: [{ type: 'text', text: 'No page tree row "x".' }],
      },
    }),
  )
  const card = env.document.body.query('card')!
  expect(card.query('title')?.textContent).toBe('No page tree row "x".')
  expect(card.query('open')).toBeUndefined()
})

it('ends a screenshot capture with an error when framing is blocked', () => {
  const { env } = boot()
  block(env)
  fromHost(
    env,
    rpc({
      method: UI_METHODS.toolResult,
      params: {
        structuredContent: { name: 'Home', capture: { id: 'c1' } },
      },
    }),
  )
  expect(env.parent.posted.at(-1)?.data).toMatchObject({
    method: UI_METHODS.callTool,
    params: {
      name: 'submit_preview_screenshot',
      arguments: {
        captureId: 'c1',
        error: expect.stringContaining('blocks the embedded preview frame'),
      },
    },
  })
})

it('shows a static card when the host refuses the handshake', () => {
  const { env } = boot()
  block(env)
  fromHost(env, rpc({ id: 1, error: { code: -32603, message: 'nope' } }))
  expect(env.document.body.query('title')?.textContent).toBe(
    'This host could not start the preview.',
  )
  expect(
    env.parent.posted.map(
      (posted) => (posted.data as { method?: string }).method,
    ),
  ).not.toContain(UI_METHODS.initialized)
})

it('answers ping and teardown while blocked', () => {
  const { env } = boot()
  block(env)
  fromHost(env, rpc({ id: 7, method: 'ping' }))
  fromHost(env, rpc({ id: 8, method: UI_METHODS.teardown, params: {} }))
  expect(env.parent.posted.slice(1).map((posted) => posted.data)).toEqual([
    rpc({ id: 7, result: {} }),
    rpc({ id: 8, result: {} }),
  ])
})

it('answers a host request that reuses the initialize id', () => {
  const { env } = boot()
  block(env)
  fromHost(env, rpc({ id: 1, method: 'ping' }))
  expect(env.parent.posted[1]?.data).toEqual(rpc({ id: 1, result: {} }))
  expect(env.document.body.query('title')).toBeUndefined()

  fromHost(env, rpc({ id: 1, result: { hostContext: {} } }))
  expect(env.parent.posted[2]?.data).toEqual(
    rpc({ method: UI_METHODS.initialized }),
  )
})

it('falls back when the app never speaks', () => {
  const { env } = boot()
  env.self.fire(1)
  expect(env.parent.posted[0]?.data).toMatchObject({
    method: UI_METHODS.initialize,
  })
})

it('ignores a block once relaying, and a second block once blocked', () => {
  const relaying = boot()
  fromApp(relaying.env, relaying.frame, rpc({ id: 1, method: 'x' }))
  block(relaying.env)
  expect(relaying.env.parent.posted).toHaveLength(1)

  const blocked = boot()
  block(blocked.env)
  block(blocked.env)
  blocked.env.self.fire(1)
  expect(blocked.env.parent.posted).toHaveLength(1)
})
