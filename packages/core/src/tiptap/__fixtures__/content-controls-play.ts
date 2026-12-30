import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  centerOf,
  createPointerEvent,
  nextFrame,
} from '#ui/__fixtures__/pointer-events.js'

type PointerType = 'mouse' | 'touch'

/** Moves the pointer over an element of the editor, which brings up its table's controls. */
export async function hoverContent(element: Element) {
  const { x, y } = centerOf(element)
  element.dispatchEvent(createPointerEvent('pointermove', x, y))
  await nextFrame()
}

/** Waits until the popup around an element stops moving. */
export async function atRest(element: Element) {
  const popup = element.closest('[role="dialog"]')
  const animations = popup?.getAnimations({ subtree: true }) ?? []
  await Promise.allSettled(animations.map(({ finished }) => finished))
}

export function findControl(name: string | RegExp) {
  return within(document.body).findByRole('button', {
    name,
  }) as Promise<HTMLButtonElement>
}

/** `userEvent` alone points at the page's corner, away from the table. */
function pointAt(control: Element, keys?: string) {
  const { x, y } = centerOf(control)
  const coords = { clientX: x, clientY: y }
  const move = { target: control, coords }
  return userEvent.pointer(keys ? [move, { ...move, keys }] : move)
}

export async function hoverControl(name: string | RegExp) {
  await pointAt(await findControl(name))
}

export const clickAt = (element: Element) => pointAt(element, '[MouseLeft]')

export async function clickControl(name: string | RegExp) {
  await clickAt(await findControl(name))
}

/** Drags from one cell to another. */
export async function selectCells(from: HTMLElement, to: HTMLElement) {
  const at = (target: HTMLElement) => {
    const { x, y } = centerOf(target)
    return { target, coords: { clientX: x, clientY: y } }
  }
  await userEvent.pointer([
    { ...at(from), keys: '[MouseLeft>]' },
    at(to),
    { ...at(to), keys: '[/MouseLeft]' },
  ])
}

/** Drags a control by some pixels on screen and holds it there. */
export async function holdControl(
  control: HTMLElement,
  by: { x?: number; y?: number },
  pointerType: PointerType = 'mouse',
) {
  const { x, y } = centerOf(control)
  const send = async (type: string, part: number) => {
    const [left, top] = [x + (by.x ?? 0) * part, y + (by.y ?? 0) * part]
    control.dispatchEvent(createPointerEvent(type, left, top, pointerType))
    await nextFrame()
  }
  await send('pointerdown', 0)
  await send('pointermove', 0.5)
  await send('pointermove', 1)
  return () => send('pointerup', 1)
}

export async function dragControl(
  control: HTMLElement,
  by: { x?: number; y?: number },
  pointerType?: PointerType,
) {
  const release = await holdControl(control, by, pointerType)
  await release()
}

/** The texts of the only table inside, by row. */
export function tableTexts(root: ParentNode) {
  const table = root.querySelector('table')
  if (!table) throw new Error('table missing')
  return [...table.rows].map((row) =>
    [...row.cells].map((cell) => cell.textContent ?? ''),
  )
}

export function waitForTable(
  root: ParentNode,
  check: (texts: string[][]) => void,
) {
  return waitFor(() => check(tableTexts(root)))
}

/** Closes `popup` with the pointer over `next`, whose `control` comes up while the popup still fades. */
export async function expectRests(
  popup: HTMLElement,
  control: string,
  next: Element,
) {
  const place = () => popup.parentElement?.getBoundingClientRect().toJSON()
  const opened = place()
  popup.style.transitionDuration = '2s'
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(popup).toHaveAttribute('data-ending-style'))
  await hoverContent(next)
  await findControl(control)
  await expect(popup).toBeInTheDocument()
  await expect(place()).toEqual(opened)
  for (const animation of popup.getAnimations()) animation.finish()
  await waitFor(() => expect(popup).not.toBeInTheDocument())
}
