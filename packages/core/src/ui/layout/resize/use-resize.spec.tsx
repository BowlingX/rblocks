import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { ResizeHandle } from './resize-handle.js'
import { useResize } from './use-resize.js'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

interface PaneProps {
  column?: number
  defaultCollapsed?: boolean
}

function Pane({ column = 600, defaultCollapsed = false }: PaneProps) {
  const { handle, isCollapsed } = useResize({
    position: 'bottom',
    defaultSize: column * 0.5,
    minSize: 120,
    maxSize: column,
    defaultCollapsed,
  })
  return (
    <div data-testid="pane" data-collapsed={isCollapsed}>
      <ResizeHandle {...handle} label="Resize" />
    </div>
  )
}

const edge = () => screen.getByRole('slider', { name: 'Resize' })
const pane = () => screen.getByTestId('pane')
const size = () => Number(edge().getAttribute('aria-valuenow'))

const measured = (height: number) =>
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(height)

function drag(by: number) {
  fireEvent.pointerDown(edge(), { clientY: 0 })
  if (by !== 0) fireEvent.pointerMove(document, { clientY: by })
  fireEvent.pointerUp(document)
}

test('a drag starts from the size the element has', () => {
  measured(200)
  render(<Pane />)
  drag(-50)
  expect(size()).toBe(250)
})

test('a drag far below the minimum folds the element', () => {
  measured(200)
  render(<Pane />)
  drag(170)
  expect(pane()).toHaveAttribute('data-collapsed', 'true')
})

test('a press while the element still opens leaves it open', () => {
  render(<Pane defaultCollapsed />)
  measured(12)
  drag(0)
  expect(pane()).toHaveAttribute('data-collapsed', 'false')
  measured(30)
  drag(0)
  expect(pane()).toHaveAttribute('data-collapsed', 'false')
})

test('a double-click toggles between the largest size and the one before', () => {
  measured(200)
  render(<Pane />)
  drag(-50)
  fireEvent.doubleClick(edge())
  expect(size()).toBe(600)
  fireEvent.doubleClick(edge())
  expect(size()).toBe(250)
})

test('a double-click falls back to the default of a container measured late', () => {
  const { rerender } = render(<Pane column={0} />)
  rerender(<Pane />)
  measured(580)
  drag(-50)
  expect(size()).toBe(600)
  fireEvent.doubleClick(edge())
  expect(size()).toBe(300)
})
