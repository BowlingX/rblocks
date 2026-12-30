import { useEffect, useRef } from 'react'

import { frameDocument } from '@rblocks/fixtures/frame'
import { expect, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { useRenderSurface } from '#cms/renderer/render-surface.js'

import { withParentStyle } from './__fixtures__/parent-style.js'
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
    <IFrame surface="canvas">
      <MountProbe />
    </IFrame>
  ),
  play: async ({ canvasElement }) => {
    const iframe = canvasElement.querySelector('iframe')
    expect(iframe).not.toBeNull()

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

function SurfaceProbe() {
  return <div data-testid="surface-probe">{useRenderSurface()}</div>
}

/**
 * The frame names its surface for `useRenderSurface` and on its `<html>`, keeps
 * its text at the size its styles set, and keeps the classes of the parent's
 * `<html>` and `<body>`, such as the font variables of `next/font`, next to its
 * own color scheme class.
 */
export const MirrorsRootClassesAndSurface = meta.story({
  beforeEach: withParentStyle(
    '.font-probe { --probe-font: Probe; }',
    'font-probe',
  ),
  render: () => (
    <IFrame surface="component-preview">
      <SurfaceProbe />
    </IFrame>
  ),
  play: async ({ canvasElement }) => {
    const frame = await frameDocument(canvasElement, 'component-preview')
    const root = frame.documentElement
    expect(root.dataset['rblocksSurface']).toBe('component-preview')
    expect(getComputedStyle(frame.body).webkitTextSizeAdjust).toBe('100%')
    await waitFor(() => {
      expect(
        getComputedStyle(frame.body).getPropertyValue('--probe-font').trim(),
      ).toBe('Probe')
    })

    document.body.classList.add('font-probe-next')
    await waitFor(() => {
      expect(frame.body).toHaveClass('font-probe', 'font-probe-next')
    })
    expect(
      root.classList.contains('dark') || root.classList.contains('light'),
    ).toBe(true)
  },
})

/** Edits of a mirrored `<style>`, as hot reloads make them, reach the frame. */
export const MirrorsStyleTextChanges = meta.story({
  beforeEach: withParentStyle(':root { --edited: before; }'),
  render: () => (
    <IFrame surface="canvas">
      <SurfaceProbe />
    </IFrame>
  ),
  play: async ({ canvasElement }) => {
    const frame = await frameDocument(canvasElement, 'canvas')
    const edited = () =>
      getComputedStyle(frame.documentElement)
        .getPropertyValue('--edited')
        .trim()
    await waitFor(() => expect(edited()).toBe('before'))

    const style = document.head.querySelector<HTMLStyleElement>(
      'style[data-testid="parent-style"]',
    )!
    ;(style.firstChild as Text).data = ':root { --edited: after; }'
    await waitFor(() => expect(edited()).toBe('after'))
  },
})

/**
 * A frame that scrolls itself keeps scrolling when a mirrored root class,
 * such as a scroll lock, hides the parent's overflow; its horizontal overflow
 * stays hidden.
 */
export const ScrollsDespiteParentScrollLock = meta.story({
  beforeEach: withParentStyle(
    '.scroll-lock { overflow: hidden; }',
    'scroll-lock',
  ),
  render: () => (
    <IFrame surface="preview" scrollable>
      <SurfaceProbe />
    </IFrame>
  ),
  play: async ({ canvasElement }) => {
    const frame = await frameDocument(canvasElement, 'preview')
    const overflowOf = (element: Element) => {
      const { overflowX, overflowY } = getComputedStyle(element)
      return { x: overflowX, y: overflowY }
    }

    await waitFor(() => {
      expect(overflowOf(frame.body)).toEqual({ x: 'hidden', y: 'auto' })
    })
    expect(overflowOf(frame.documentElement)).toEqual({
      x: 'visible',
      y: 'visible',
    })
  },
})

function frameState(canvasElement: HTMLElement, testId: string) {
  const root = within(canvasElement).getByTestId(testId)
  const iframe = root.querySelector('iframe')!
  return {
    inert: iframe.inert,
    pointerEvents: getComputedStyle(iframe).pointerEvents,
    blocked: root.querySelector('[aria-hidden="true"]') !== null,
  }
}

/**
 * A frame that is not interactive leaves pointer events to the canvas and is
 * inert, unless `inert={false}` keeps its content in the accessibility tree;
 * an interactive frame takes pointer events and is not inert.
 */
export const InertApartFromInteractive = meta.story({
  render: () => (
    <>
      <div data-testid="default">
        <IFrame surface="canvas">
          <SurfaceProbe />
        </IFrame>
      </div>
      <div data-testid="readable">
        <IFrame surface="canvas" inert={false}>
          <SurfaceProbe />
        </IFrame>
      </div>
      <div data-testid="interactive">
        <IFrame surface="canvas" interactive>
          <SurfaceProbe />
        </IFrame>
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    expect(frameState(canvasElement, 'default')).toEqual({
      inert: true,
      pointerEvents: 'none',
      blocked: true,
    })
    expect(frameState(canvasElement, 'readable')).toEqual({
      inert: false,
      pointerEvents: 'none',
      blocked: true,
    })
    expect(frameState(canvasElement, 'interactive')).toEqual({
      inert: false,
      pointerEvents: 'auto',
      blocked: false,
    })
  },
})
