import { afterEach, describe, expect, it, vi } from 'vitest'

import { syncNodes } from '../sync.js'

const settle = () => new Promise((resolve) => setTimeout(resolve))

function mirroredHead(html: string) {
  const source = document.createElement('div')
  source.innerHTML = html
  document.body.append(source)
  const frame = document.implementation.createHTMLDocument()
  const observer = syncNodes({
    replicateNodesSelector: 'style, link[rel="stylesheet"]',
    sourceSelector: () => source,
    targetSelector: () => frame.head,
  })
  return { source, head: frame.head, observer }
}

describe('syncNodes', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('mirrors stylesheets added, removed and rewritten after the first copy', async () => {
    const { source, head, observer } = mirroredHead(
      '<style>.a { color: red }</style>',
    )
    expect(head.innerHTML).toBe('<style>.a { color: red }</style>')

    const style = source.querySelector('style')!
    style.textContent = '.a { color: blue }'
    source.insertAdjacentHTML(
      'beforeend',
      '<link rel="stylesheet" href="/b.css">',
    )
    await settle()
    expect(head.innerHTML).toBe(
      '<style>.a { color: blue }</style><link rel="stylesheet" href="/b.css">',
    )

    style.remove()
    await settle()
    expect(head.innerHTML).toBe('<link rel="stylesheet" href="/b.css">')
    observer?.disconnect()
  })

  it('mirrors edits of a stylesheet text node and of stylesheet attributes', async () => {
    const { source, head, observer } = mirroredHead(
      '<style>.a { color: red }</style><link rel="stylesheet" href="/a.css">',
    )

    const text = source.querySelector('style')!.firstChild as Text
    text.data = '.a { color: green }'
    source.querySelector('link')!.setAttribute('href', '/a.css?v=2')
    source.querySelector('style')!.setAttribute('media', 'print')
    await settle()

    expect(head.innerHTML).toBe(
      '<style media="print">.a { color: green }</style><link rel="stylesheet" href="/a.css?v=2">',
    )
    observer?.disconnect()
  })

  it('mirrors a link that becomes a stylesheet and drops one that stops being one', async () => {
    const { source, head, observer } = mirroredHead(
      '<link rel="preload" as="style" href="/a.css"><link rel="stylesheet" href="/b.css">',
    )
    expect(head.innerHTML).toBe('<link rel="stylesheet" href="/b.css">')

    const [preload, stylesheet] = source.querySelectorAll('link')
    preload!.setAttribute('rel', 'stylesheet')
    stylesheet!.removeAttribute('rel')
    await settle()

    expect(head.innerHTML).toBe(
      '<link rel="stylesheet" as="style" href="/a.css">',
    )
    observer?.disconnect()
  })

  it('updates the attributes of a mirrored link in place, without loading it again', async () => {
    const { source, head, observer } = mirroredHead(
      '<link rel="stylesheet" href="/a.css">',
    )
    const mirrored = head.querySelector('link')

    source.querySelector('link')!.dataset['state'] = 'loaded'
    await settle()

    expect(head.querySelector('link')).toBe(mirrored)
    expect(mirrored?.dataset['state']).toBe('loaded')
    observer?.disconnect()
  })

  it('imports a stylesheet added and filled in one batch once', async () => {
    const { source, head, observer } = mirroredHead('')
    const importNode = vi.spyOn(head.ownerDocument, 'importNode')

    const style = document.createElement('style')
    source.append(style)
    style.textContent = '.a { color: red }'
    await settle()

    expect(head.innerHTML).toBe('<style>.a { color: red }</style>')
    expect(importNode).toHaveBeenCalledTimes(1)
    observer?.disconnect()
  })
})
