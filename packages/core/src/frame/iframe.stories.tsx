import { useEffect, useRef } from 'react'

import { expect, fn, userEvent, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'

import { IFrame } from './iframe.js'

const mountUrls: string[] = []

function MountProbe() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el) mountUrls.push(el.ownerDocument.URL)
  }, [])
  return (
    <div ref={ref} data-testid="mount-probe">
      Probe content
    </div>
  )
}

/**
 * Renders children into a same-origin srcdoc iframe and mirrors the parent
 * document's style/link nodes into the iframe head.
 */
const meta = preview.meta({
  title: 'Frame/IFrame',
  component: IFrame,
})

/**
 * Children must only ever mount into the committed srcdoc document — never
 * into the transient about:blank document the iframe starts with.
 */
export const MountsOnlyIntoCommittedSrcdoc = meta.story({
  beforeEach: () => {
    mountUrls.length = 0
  },
  render: () => (
    <IFrame>
      <MountProbe />
    </IFrame>
  ),
  play: async ({ canvasElement }) => {
    const iframe = canvasElement.querySelector('iframe')
    expect(iframe).not.toBeNull()
    expect(iframe!.sandbox.value).toBe('allow-same-origin allow-forms')

    await waitFor(() => {
      expect(
        iframe!.contentDocument?.querySelector('[data-testid="mount-probe"]'),
      ).not.toBeNull()
    })

    expect(mountUrls.length).toBeGreaterThan(0)
    for (const url of mountUrls) {
      expect(url).toBe('about:srcdoc')
      expect(url).not.toBe('about:blank')
    }

    await waitFor(() => {
      expect(
        iframe!.contentDocument!.head.querySelector(
          'style, link[rel="stylesheet"]',
        ),
      ).not.toBeNull()
    })
  },
})

const handleBlockedNavigation = fn()

/**
 * Every navigation of the frame document is cancelled, so links, anchors and
 * forms never unload the portal mount node.
 */
export const BlocksNavigation = meta.story({
  beforeEach: () => {
    handleBlockedNavigation.mockClear()
  },
  render: () => (
    <IFrame interactive onBlockedNavigation={handleBlockedNavigation}>
      <a href="https://example.com/elsewhere">Page link</a>
      <a href="#section">Anchor link</a>
      <form action="/submit">
        <button type="submit">Submit</button>
      </form>
    </IFrame>
  ),
  play: async ({ canvasElement }) => {
    const iframe = canvasElement.querySelector('iframe')!
    await waitFor(() => {
      expect(iframe.contentDocument?.querySelector('form')).not.toBeNull()
    })
    const body = iframe.contentDocument!.body

    const [pageLink, anchorLink] = body.querySelectorAll('a')
    await userEvent.click(pageLink!)
    await userEvent.click(anchorLink!)
    await userEvent.click(body.querySelector('button')!)
    await waitFor(() => {
      expect(handleBlockedNavigation).toHaveBeenCalledTimes(3)
    })

    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(iframe.contentDocument!.URL).toBe('about:srcdoc')
    expect(body.querySelector('form')).not.toBeNull()
  },
})
