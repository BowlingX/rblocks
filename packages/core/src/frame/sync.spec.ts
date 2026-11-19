import { afterEach, describe, expect, it } from 'vitest'

import { syncNodes } from './sync.js'

const SELECTOR = 'style, link[rel="stylesheet"]'

function setup() {
  const source = document.createElement('div')
  const target = document.createElement('div')
  source.innerHTML = '<style>a{}</style><meta name="skip">'
  target.innerHTML = '<style>stale{}</style>'
  document.body.append(source, target)
  const observer = syncNodes({
    replicateNodesSelector: SELECTOR,
    sourceSelector: () => source,
    targetSelector: () => target,
  })
  const settle = () => new Promise((resolve) => setTimeout(resolve))
  return { source, target, observer, settle }
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('syncNodes', () => {
  it('replaces the target’s matching nodes with copies of the source’s', () => {
    const { target, observer } = setup()
    expect(target.innerHTML).toBe('<style>a{}</style>')
    observer?.disconnect()
  })

  it('follows added, removed, edited and attribute-changed nodes', async () => {
    const { source, target, observer, settle } = setup()
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/a.css'
    source.append(link)
    await settle()
    expect(target.querySelector('link')?.getAttribute('href')).toBe('/a.css')

    link.href = '/b.css'
    source.querySelector('style')!.textContent = 'b{}'
    await settle()
    expect(target.querySelector('link')?.getAttribute('href')).toBe('/b.css')
    expect(target.querySelector('style')?.textContent).toBe('b{}')

    link.rel = 'preload'
    source.querySelector('style')!.remove()
    await settle()
    expect(target.innerHTML).toBe('')
    observer?.disconnect()
  })

  it('does nothing without a source or target', () => {
    expect(
      syncNodes({
        replicateNodesSelector: SELECTOR,
        sourceSelector: () => null,
        targetSelector: () => document.body,
      }),
    ).toBeUndefined()
  })
})
