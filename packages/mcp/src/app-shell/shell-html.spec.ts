import { describe, expect, it } from 'vitest'

import { fakeEnv } from './__fixtures__/fake-window.js'
import { previewShellHtml, previewShellScript } from './shell-html.js'

const APP_URL = 'https://app.example.com/mcp-app'
const APP_ORIGIN = 'https://app.example.com'

describe('previewShellHtml', () => {
  it('embeds a script that boots against a bare window', () => {
    const env = fakeEnv()
    const run = new Function(
      'window',
      'document',
      previewShellScript({ appUrl: APP_URL, appOrigin: APP_ORIGIN }),
    )
    run(env.self, env.document)
    expect(env.document.body.children[0]?.src).toBe(APP_URL)
  })

  it('keeps the options from closing the script tag', () => {
    const html = previewShellHtml({
      appUrl: `${APP_URL}?x=</script><script>alert(1)</script>`,
      appOrigin: APP_ORIGIN,
    })
    expect(html.split('</script>')).toHaveLength(2)
  })
})
