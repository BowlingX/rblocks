import type { ReactNode } from 'react'

import { detectPlatform } from '@tanstack/react-hotkeys'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Topbar } from '#ui/layout/topbar'

import * as Preview from './namespace.js'

const mod = detectPlatform() === 'mac' ? 'Meta' : 'Control'
const handleBack = fn()
const handlePlay = fn()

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
  areaWidth,
  children,
}: {
  loading?: boolean
  areaWidth?: number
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
          maxWidth: areaWidth,
          zIndex: 'var(--blocks-z-chrome)',
        }}
      >
        <Preview.Frame loading={loading}>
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

    await userEvent.keyboard(`{${mod}>}.{/${mod}}`)
    await waitFor(() => {
      expectNear(Number(widthInput.value), clampedTo(375))
    })

    await userEvent.keyboard(`{${mod}>},{/${mod}}`)
    await waitFor(() => {
      expectNear(Number(widthInput.value), clampedTo(768))
    })

    await userEvent.click(canvas.getByRole('button', { name: 'Back' }))
    expect(handleBack).toHaveBeenCalledOnce()

    await userEvent.click(canvas.getByRole('button', { name: 'Preview' }))
    expect(handlePlay).toHaveBeenCalledOnce()
  },
})

export const ManualWidthNamesItsRange = meta.story({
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
        canvas.getByRole('button', { name: tabletFits ? 'Tablet' : 'Mobile' }),
      ).toBeVisible()
    })

    await userEvent.clear(widthInput)
    await userEvent.type(widthInput, '700')
    await userEvent.tab()
    await waitFor(() => {
      expect(canvas.getByRole('button', { name: 'Mobile' })).toBeVisible()
    })
  },
})

export const PresetsWiderThanAreaDisabled = meta.story({
  render: () => <PreviewShell areaWidth={900} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    await userEvent.click(await canvas.findByRole('button', { name: 'Tablet' }))
    expect(
      await body.findByRole('menuitem', { name: 'Desktop' }),
    ).toHaveAttribute('aria-disabled', 'true')
    expect(
      body.getByRole('menuitem', { name: /Tablet$/u }),
    ).not.toHaveAttribute('aria-disabled')
  },
})

const expectInputNumber = (input: HTMLInputElement, value: number) =>
  waitFor(() => {
    expect(Number(input.value)).toBe(value)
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
    const shrunkHeight = (by: number) =>
      Math.max(autoHeight - by, Math.min(240, autoHeight))
    dragPointer(bottomHandle, 0, -40)
    await expectInputNumber(heightInput, shrunkHeight(40))

    dragPointer(bottomHandle, 0, 2000)
    await expectInputNumber(heightInput, autoHeight)

    dragPointer(rightHandle!, -3000, 0)
    await expectInputNumber(widthInput, 240)

    rightHandle!.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expectInputNumber(widthInput, 250)
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    await expectInputNumber(widthInput, 240)

    bottomHandle.focus()
    await userEvent.keyboard('{ArrowUp}')
    await expectInputNumber(heightInput, shrunkHeight(10))
    await userEvent.keyboard('{ArrowDown}')
    await expectInputNumber(heightInput, autoHeight)

    await userEvent.keyboard('{ArrowUp}')
    await userEvent.dblClick(bottomHandle)
    await expectInputNumber(heightInput, autoHeight)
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
