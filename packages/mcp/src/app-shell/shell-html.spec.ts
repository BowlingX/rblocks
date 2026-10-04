import { expect, it } from 'vitest'

import { fakeEnv } from './__fixtures__/fake-window.js'
import { UI_METHODS } from './protocol.js'
import { previewShellHtml, previewShellScript } from './shell-html.js'

const APP_URL = 'https://app.example.com/mcp-app'
const APP_ORIGIN = 'https://app.example.com'

function bootScript() {
  const env = fakeEnv()
  const run = new Function(
    'window',
    'document',
    previewShellScript({ appUrl: APP_URL, appOrigin: APP_ORIGIN }),
  )
  run(env.self, env.document)
  return env
}

it('embeds a script that boots against a bare window', () => {
  const env = bootScript()
  expect(env.document.body.children[0]?.src).toBe(APP_URL)
})

it('serialises every relay part the blocked fallback needs', () => {
  const env = bootScript()
  env.document.dispatch('securitypolicyviolation', {
    violatedDirective: 'frame-src',
  })
  env.self.dispatch('message', {
    data: {
      jsonrpc: '2.0',
      method: UI_METHODS.toolResult,
      params: { structuredContent: { name: 'Home', editorUrl: APP_URL } },
    },
    source: env.parent,
    origin: 'https://host',
  })
  env.document.body.query('open')?.click()
  expect(env.document.body.query('title')?.textContent).toBe('Home')
  expect(env.parent.posted.at(-1)?.data).toMatchObject({
    method: UI_METHODS.openLink,
    params: { url: APP_URL },
  })
})

it('keeps the options from closing the script tag', () => {
  const html = previewShellHtml({
    appUrl: `${APP_URL}?x=</script><script>alert(1)</script>`,
    appOrigin: APP_ORIGIN,
  })
  expect(html.split('</script>')).toHaveLength(2)
})
