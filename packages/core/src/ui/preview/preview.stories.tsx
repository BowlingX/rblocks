import type { ReactNode } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Topbar } from '#ui/layout/topbar'

import * as Preview from './namespace.js'

const handleBack = fn()
const handlePlay = fn()
const handleBlockedNavigation = fn()

function DemoPage() {
  return (
    <div
      style={{ fontFamily: 'sans-serif', background: '#fff', color: '#111' }}
    >
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <h1 style={{ fontSize: '3rem', margin: 0 }}>Landing Page.</h1>
          <p style={{ fontSize: '2rem', color: '#999', margin: 0 }}>
            Simple, bold.
          </p>
        </div>
      </div>
      <div style={{ width: 1400, height: 100, background: '#eee' }} />
      <div style={{ minHeight: '100vh', background: '#fafafa' }} />
    </div>
  )
}

function PreviewShell({
  loading = false,
  children,
}: {
  loading?: boolean
  children?: ReactNode
}) {
  return (
    <Preview.Root>
      <Topbar
        menubar={
          loading ? (
            <Preview.MenuSkeleton />
          ) : (
            <Preview.MenuControls onBack={handleBack} />
          )
        }
        actions={
          loading ? (
            <Preview.MenuSkeleton controls={4} />
          ) : (
            <Preview.MenuViewportSelection />
          )
        }
        trailing={<Preview.PlayButton onClick={handlePlay} />}
      />
      <div
        style={{
          position: 'fixed',
          insetBlockStart: '3rem',
          insetBlockEnd: 0,
          insetInline: 0,
          zIndex: 'var(--blocks-z-chrome)',
        }}
      >
        <Preview.Frame
          loading={loading}
          onBlockedNavigation={handleBlockedNavigation}
        >
          {children ?? <DemoPage />}
        </Preview.Frame>
      </div>
    </Preview.Root>
  )
}

/**
 * Device preview: composable topbar controls and a frame that
 * renders its children inside an iframe at the selected viewport size.
 */
const meta = preview.meta({
  title: 'UI/Preview',
  component: Preview.Frame,
  parameters: { layout: 'fullscreen' },
})

function frameArea(canvasElement: HTMLElement) {
  return canvasElement.querySelector<HTMLElement>(
    '[data-blocks-preview-frame]',
  )!
}

function pxValue(value: string) {
  return Number(value.replace('px', ''))
}

function availableWidth(canvasElement: HTMLElement) {
  const area = frameArea(canvasElement)
  const style = getComputedStyle(area)
  return Math.round(
    area.clientWidth - pxValue(style.paddingLeft) - pxValue(style.paddingRight),
  )
}

function waitForFrameReady(canvasElement: HTMLElement) {
  return waitFor(() => {
    expect(
      frameArea(canvasElement).querySelector('[data-ready]'),
    ).not.toBeNull()
  })
}

function expectNear(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1)
}

function dragPointer(target: Element, deltaX: number, deltaY: number) {
  const rect = target.getBoundingClientRect()
  const startX = rect.x + rect.width / 2
  const startY = rect.y + rect.height / 2
  target.dispatchEvent(
    new PointerEvent('pointerdown', {
      clientX: startX,
      clientY: startY,
      bubbles: true,
    }),
  )
  document.dispatchEvent(
    new PointerEvent('pointermove', {
      clientX: startX + deltaX,
      clientY: startY + deltaY,
      bubbles: true,
    }),
  )
  document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
}

export const Default = meta.story({
  render: () => <PreviewShell />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const iframe = canvasElement.querySelector('iframe')
    expect(iframe).not.toBeNull()

    await waitFor(() => {
      expect(iframe!.contentDocument?.body.textContent).toContain(
        'Landing Page.',
      )
    })

    expect(iframe!.getAttribute('scrolling')).toBeNull()
    expect(iframe!.inert).toBe(false)

    const widthInput = canvas.getByLabelText<HTMLInputElement>('Viewport width')
    const heightInput =
      canvas.getByLabelText<HTMLInputElement>('Viewport height')

    await waitFor(() => {
      const expected = Math.min(1024, availableWidth(canvasElement))
      expectNear(Number(widthInput.value), expected)
    })
    await waitFor(() => {
      expect(Number(heightInput.value)).toBeGreaterThan(0)
      expectNear(
        Number(heightInput.value),
        Math.round(iframe!.getBoundingClientRect().height),
      )
    })
  },
})

/** Cancelled frame navigations reach the `onBlockedNavigation` callback. */
export const LinksStayInFrame = meta.story({
  beforeEach: () => {
    handleBlockedNavigation.mockClear()
  },
  render: () => (
    <PreviewShell>
      <a href="https://example.com/somewhere-else">Page link</a>
    </PreviewShell>
  ),
  play: async ({ canvasElement }) => {
    const iframe = canvasElement.querySelector('iframe')!
    await waitFor(() => {
      expect(iframe.contentDocument?.querySelector('a')).not.toBeNull()
    })

    await userEvent.click(iframe.contentDocument!.querySelector('a')!)
    await waitFor(() => {
      expect(handleBlockedNavigation).toHaveBeenCalledTimes(1)
    })
  },
})

export const DeviceSwitching = meta.story({
  render: () => <PreviewShell />,
  play: async ({ canvasElement }) => {
    handleBack.mockClear()
    handlePlay.mockClear()
    const canvas = within(canvasElement)
    const body = within(document.body)
    const widthInput = canvas.getByLabelText<HTMLInputElement>('Viewport width')
    const clampedTo = (width: number) =>
      Math.min(width, availableWidth(canvasElement))

    await userEvent.click(canvas.getByRole('button', { name: 'Desktop' }))
    await userEvent.click(await body.findByRole('menuitem', { name: 'Tablet' }))
    await waitFor(() => {
      expectNear(Number(widthInput.value), clampedTo(768))
    })

    await userEvent.keyboard('{Meta>}.{/Meta}')
    await waitFor(() => {
      expectNear(Number(widthInput.value), clampedTo(375))
    })

    await userEvent.keyboard('{Meta>},{/Meta}')
    await waitFor(() => {
      expectNear(Number(widthInput.value), clampedTo(768))
    })

    await userEvent.click(canvas.getByRole('button', { name: 'Back' }))
    expect(handleBack).toHaveBeenCalledOnce()

    await userEvent.click(canvas.getByRole('button', { name: 'Preview' }))
    expect(handlePlay).toHaveBeenCalledOnce()
  },
})

export const ManualWidthMapsToPreset = meta.story({
  render: () => <PreviewShell />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const widthInput = canvas.getByLabelText('Viewport width')
    const tabletFits = availableWidth(canvasElement) >= 768

    await userEvent.clear(widthInput)
    await userEvent.type(widthInput, '768')
    await userEvent.tab()
    await waitFor(() => {
      expect(
        canvas.getByRole('button', { name: tabletFits ? 'Tablet' : 'Custom' }),
      ).toBeVisible()
    })

    await userEvent.clear(widthInput)
    await userEvent.type(widthInput, '700')
    await userEvent.tab()
    await waitFor(() => {
      expect(canvas.getByRole('button', { name: 'Custom' })).toBeVisible()
    })
  },
})

export const ResizeHandles = meta.story({
  render: () => <PreviewShell />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const widthInput = canvas.getByLabelText<HTMLInputElement>('Viewport width')
    const heightInput =
      canvas.getByLabelText<HTMLInputElement>('Viewport height')
    await waitFor(() => {
      expect(Number(heightInput.value)).toBeGreaterThan(0)
    })
    await waitForFrameReady(canvasElement)

    const [, rightHandle] = canvas.getAllByRole('slider', {
      name: 'Resize viewport width',
    })
    const startWidth = Number(widthInput.value)
    dragPointer(rightHandle!, 50, 0)
    await waitFor(() => {
      const expected = Math.min(startWidth + 100, availableWidth(canvasElement))
      expectNear(Number(widthInput.value), expected)
    })

    const bottomHandle = canvas.getByRole('slider', {
      name: 'Resize viewport height',
    })
    const autoHeight = Number(heightInput.value)
    dragPointer(bottomHandle, 0, -40)
    await waitFor(() => {
      expect(Number(heightInput.value)).toBe(
        Math.max(autoHeight - 40, Math.min(240, autoHeight)),
      )
    })

    dragPointer(bottomHandle, 0, 2000)
    await waitFor(() => {
      expect(Number(heightInput.value)).toBe(autoHeight)
    })

    dragPointer(rightHandle!, -3000, 0)
    await waitFor(() => {
      expect(widthInput).toHaveValue('240')
    })

    rightHandle!.focus()
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => {
      expect(widthInput).toHaveValue('250')
    })
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    await waitFor(() => {
      expect(widthInput).toHaveValue('240')
    })

    bottomHandle.focus()
    await userEvent.keyboard('{ArrowUp}')
    await waitFor(() => {
      expect(Number(heightInput.value)).toBe(
        Math.max(autoHeight - 10, Math.min(240, autoHeight)),
      )
    })
    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => {
      expect(Number(heightInput.value)).toBe(autoHeight)
    })

    await userEvent.keyboard('{ArrowUp}')
    await userEvent.dblClick(bottomHandle)
    await waitFor(() => {
      expect(Number(heightInput.value)).toBe(autoHeight)
    })
  },
})

/** While content loads, the frame chrome doubles as the skeleton with disabled handles. */
export const Loading = meta.story({
  render: () => <PreviewShell loading />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const wrapper =
      frameArea(canvasElement).querySelector<HTMLElement>('[data-loading]')!
    expect(wrapper).not.toBeNull()
    expect(Object.hasOwn(wrapper.dataset, 'ready')).toBe(false)
    const iframe = canvasElement.querySelector('iframe')!
    expect(iframe).not.toBeNull()
    expect(iframe.contentDocument?.body?.textContent ?? '').not.toContain(
      'Landing Page.',
    )
    await waitFor(() => {
      expectNear(
        wrapper.getBoundingClientRect().width,
        Math.min(1024, availableWidth(canvasElement)),
      )
    })

    expect(canvas.getAllByRole('status')).toHaveLength(2)

    const handles = canvas.getAllByRole('slider')
    expect(handles).toHaveLength(3)
    for (const handle of handles) {
      expect(handle).toHaveAttribute('aria-disabled', 'true')
      expect(handle).toHaveAttribute('tabindex', '-1')
    }

    const widthBefore = wrapper.getBoundingClientRect().width
    dragPointer(handles[1]!, 50, 0)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expectNear(wrapper.getBoundingClientRect().width, widthBefore)
  },
})

export const Fullscreen = meta.story({
  render: () => <PreviewShell />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('button', { name: 'Toggle fullscreen' }),
    )
    await waitFor(() => {
      expect(canvasElement.querySelector('[data-fullscreen]')).not.toBeNull()
    })
    await waitFor(() => {
      const pseudos = document
        .getAnimations()
        .map((a) =>
          a.effect instanceof KeyframeEffect ? a.effect.pseudoElement : null,
        )
      expect(pseudos).toContain('::view-transition-group(blocks-preview-frame)')
    })

    const area = frameArea(canvasElement)
    const rect = area.getBoundingClientRect()
    expect(rect.width).toBe(window.innerWidth)
    expect(rect.height).toBe(window.innerHeight)

    const iframe = canvasElement.querySelector('iframe')!
    await waitFor(() => {
      expectNear(iframe.getBoundingClientRect().width, window.innerWidth)
      expectNear(iframe.getBoundingClientRect().height, window.innerHeight)
    })

    expect(
      canvas.getByRole('button', { name: 'Exit fullscreen' }),
    ).toBeVisible()
    await waitFor(() => {
      expect(area.contains(document.elementFromPoint(20, 20))).toBe(true)
    })

    await userEvent.keyboard('{Escape}')
    await waitFor(() => {
      expect(canvasElement.querySelector('[data-fullscreen]')).toBeNull()
    })
  },
})
