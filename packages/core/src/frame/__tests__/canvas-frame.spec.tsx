import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CanvasFrame, type RegisteredIframe } from '../canvas-frame.js'

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener: vi.fn() })),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderFrame(
  id: string,
  register: (frame: RegisteredIframe) => () => void,
) {
  return render(
    <CanvasFrame id={id} docKey="doc" register={register}>
      <p>content</p>
    </CanvasFrame>,
  )
}

describe('CanvasFrame', () => {
  it('registers its iframe under its id and removes it on unmount', () => {
    const unregister = vi.fn()
    const register = vi.fn((_frame: RegisteredIframe) => unregister)
    const { container, unmount } = renderFrame('frame-a', register)

    expect(register).toHaveBeenCalledOnce()
    const [frame] = register.mock.calls[0]!
    expect(frame.id).toBe('frame-a')
    expect(frame.iframeRef.current).toBe(container.querySelector('iframe'))

    unmount()
    expect(unregister).toHaveBeenCalledOnce()
  })

  it('registers again under a new id', () => {
    const unregister = vi.fn()
    const register = vi.fn((_frame: RegisteredIframe) => unregister)
    const { rerender } = renderFrame('frame-a', register)

    rerender(
      <CanvasFrame id="frame-b" docKey="doc" register={register}>
        <p>content</p>
      </CanvasFrame>,
    )
    expect(unregister).toHaveBeenCalledOnce()
    expect(register.mock.calls.map(([frame]) => frame.id)).toEqual([
      'frame-a',
      'frame-b',
    ])
  })

  it('stays hidden until its document has settled', () => {
    const { container } = renderFrame('frame-a', () => () => {})
    expect(
      (container.firstElementChild as HTMLElement).dataset['ready'],
    ).toBeUndefined()
  })
})
