import { type ReactNode, StrictMode } from 'react'

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { afterEach, expect, test, vi } from 'vitest'

import type { PopoverStackStore } from './popover-stack-store.js'

import { pageAround } from './page-around.js'
import { PopoverStackBack } from './popover-stack-back.js'
import { PopoverStackBoundary } from './popover-stack-boundary.js'
import { type GoBack, usePopoverStack } from './popover-stack-context.js'
import { PopoverStackLayer } from './popover-stack-layer.js'
import { PopoverStack } from './popover-stack.js'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

interface Open {
  locked?: boolean
  second?: boolean
  third?: boolean
  empty?: boolean
}

function setup() {
  const onBack = vi.fn()
  let stack: PopoverStackStore | null = null
  const goBackRef: { current: GoBack | null } = { current: null }
  function Handle() {
    stack = usePopoverStack()
    return null
  }
  const page = (label: string, rest?: ReactNode) => (
    <>
      <PopoverStackBack />
      <div data-panel="">
        <input aria-label={`${label} field`} />
      </div>
      {rest}
    </>
  )
  const layer = (
    label: string,
    open: boolean,
    content: ReactNode,
    locked = false,
  ) => (
    <PopoverStackLayer
      id={label}
      open={open}
      label={label}
      onBack={onBack}
      locked={locked}
    >
      {content}
    </PopoverStackLayer>
  )
  const tree = ({
    locked,
    second = false,
    third = false,
    empty = false,
  }: Open) => (
    <IntlProvider locale="en">
      <PopoverStackBoundary goBackRef={goBackRef}>
        <PopoverStack label="First">
          <Handle />
          {page('First')}
          {layer(
            'Second',
            second,
            page('Second', layer('Third', third, page('Third'))),
            locked,
          )}
          {layer('Empty', empty, <p>Nothing to fill in</p>)}
        </PopoverStack>
      </PopoverStackBoundary>
    </IntlProvider>
  )
  const { rerender } = render(tree({}), { wrapper: StrictMode })
  return {
    onBack,
    stack: stack!,
    goBack: () => goBackRef.current?.(),
    show: (open: Open) => rerender(tree(open)),
  }
}

const field = (label: string) => screen.getByLabelText(`${label} field`)
const pageOf = (label: string) => screen.getByLabelText(label)
const position = (label: string) =>
  screen.queryByLabelText(label)?.dataset['position']
const shows = (label: string) =>
  waitFor(() => expect(position(label)).toBe('current'))

test('is as tall as its page from the start, so the first change animates', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(120)
  setup()
  expect(pageOf('First').parentElement).toHaveStyle({ height: '120px' })
})

test('leaves focus alone when the stack opens', () => {
  setup()
  expect(document.body).toHaveFocus()
})

test('mounts a page only while it is open', async () => {
  const { show } = setup()
  expect(screen.queryByLabelText('Second')).not.toBeInTheDocument()
  show({ second: true })
  await shows('Second')

  show({})
  await waitFor(() =>
    expect(screen.queryByLabelText('Second')).not.toBeInTheDocument(),
  )
})

test('keeps a page above until it is laid out', async () => {
  const { show } = setup()
  show({ second: true })
  expect(position('Second')).toBe('above')
  expect(position('First')).toBe('current')
  await shows('Second')
  expect(position('First')).toBe('below')
})

test('focuses the first field of a page that opens, past its back button', async () => {
  const { show } = setup()
  show({ second: true })
  await waitFor(() => expect(field('Second')).toHaveFocus())
  expect(pageOf('First')).toHaveAttribute('inert')
})

test('focuses the page itself when it has nothing to focus', async () => {
  const { show } = setup()
  show({ empty: true })
  await waitFor(() => expect(pageOf('Empty')).toHaveFocus())
})

test('gives a page back its value and focus when the one above closes', async () => {
  const { show } = setup()
  fireEvent.change(field('First'), { target: { value: 'kept' } })
  field('First').focus()
  show({ second: true })
  await shows('Second')

  show({})

  expect(field('First')).toHaveValue('kept')
  expect(field('First')).toHaveFocus()
  expect(position('Second')).toBe('above')
})

test('names the page below in the back button, which the first page has none of', async () => {
  const { onBack, show } = setup()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()

  show({ second: true })
  await shows('Second')
  fireEvent.click(screen.getByRole('button', { name: 'Back to First' }))

  expect(onBack).toHaveBeenCalledOnce()
})

test('opens several pages in one move while held, and leaves focus to the caller', async () => {
  const { stack, show } = setup()
  const release = stack.hold()
  show({ second: true, third: true })
  await waitFor(() => expect(stack.isOpen('Third')).toBe(true))
  expect(position('First')).toBe('current')
  expect(position('Second')).toBe('above')

  act(release)

  expect(position('Third')).toBe('current')
  expect(position('Second')).toBe('below')
  expect(document.body).toHaveFocus()
})

test('a page replaced by another leaves to the side of the pages below', async () => {
  const { stack, show } = setup()
  show({ second: true })
  await shows('Second')

  const release = stack.hold()
  show({ second: true, empty: true })
  await waitFor(() => expect(stack.isOpen('Empty')).toBe(true))
  show({ empty: true })
  expect(position('Second')).toBe('current')
  act(release)

  expect(position('Empty')).toBe('current')
  expect(position('Second')).toBe('below')
})

test('goes back from the page that shows, and nowhere from the first', async () => {
  const { goBack, onBack, show } = setup()
  expect(goBack()).toBe(false)

  show({ second: true })
  await shows('Second')

  expect(goBack()).toBe(true)
  expect(onBack).toHaveBeenCalledOnce()
})

test('goes back from every page that does not lead to the one asked for', async () => {
  const { onBack, stack, show } = setup()
  show({ second: true, third: true })
  await shows('Third')
  pageAround(field('Third'))!.show()
  expect(onBack).not.toHaveBeenCalled()

  pageAround(field('First'))!.show()
  expect(onBack).toHaveBeenCalledTimes(2)
  expect(stack.isOpen('Third')).toBe(true)
})

test('a page that closes takes the ones on top of it along', async () => {
  const { stack, show } = setup()
  show({ second: true, third: true })
  await shows('Third')

  act(() => stack.close('Second'))

  expect(stack.isOpen('Third')).toBe(false)
  expect(position('First')).toBe('current')
})

test('is on no page outside a stack', () => {
  setup()
  expect(pageAround(document.body)).toBeNull()
})

test('leads nowhere from a locked page', async () => {
  const { goBack, onBack, show } = setup()
  show({ second: true, locked: true })
  await shows('Second')

  expect(screen.getByRole('button', { name: 'Back to First' })).toBeDisabled()
  expect(goBack()).toBe(true)
  expect(onBack).not.toHaveBeenCalled()
})
