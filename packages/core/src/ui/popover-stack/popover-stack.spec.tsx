import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { afterEach, expect, test, vi } from 'vitest'

import { PopoverStackBack } from './popover-stack-back.js'
import { PopoverStack } from './popover-stack.js'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const page = (
  label: string,
  content = <input aria-label={`${label} field`} />,
) => ({
  key: label,
  label,
  content: (
    <>
      <PopoverStackBack />
      {content}
    </>
  ),
})

const FIRST = page('First')
const SECOND = page('Second')
const THIRD = page('Third', <p>Nothing to fill in</p>)

function setup() {
  const onBack = vi.fn()
  const stack = (pages: (typeof FIRST)[]) => (
    <IntlProvider locale="en">
      <PopoverStack pages={pages} onBack={onBack} />
    </IntlProvider>
  )
  const { rerender } = render(stack([FIRST]))
  return {
    onBack,
    show: (...pages: (typeof FIRST)[]) => rerender(stack(pages)),
  }
}

const field = (label: string) => screen.getByLabelText(`${label} field`)

const pageOf = (label: string) => screen.getByLabelText(label)

test('is as tall as its page from the start, so the first change animates', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(120)
  setup()
  expect(pageOf('First').parentElement).toHaveStyle({ height: '120px' })
})

test('leaves focus alone when the stack opens', () => {
  setup()
  expect(document.body).toHaveFocus()
})

test('focuses the first field of a page that opens, past its back button', () => {
  const { show } = setup()
  show(FIRST, SECOND)
  expect(field('Second')).toHaveFocus()
  expect(pageOf('First')).toHaveAttribute('inert')
})

test('focuses the page itself when it has nothing to focus', () => {
  const { show } = setup()
  show(FIRST, THIRD)
  expect(pageOf('Third')).toHaveFocus()
})

test('gives a page back its value and focus when the one above closes', () => {
  const { show } = setup()
  fireEvent.change(field('First'), { target: { value: 'kept' } })
  field('First').focus()
  show(FIRST, SECOND)

  show(FIRST)

  expect(field('First')).toHaveValue('kept')
  expect(field('First')).toHaveFocus()
  expect(pageOf('Second')).toHaveAttribute('data-position', 'above')
})

test('names the page below in the back button, which the first page has none of', () => {
  const { onBack, show } = setup()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()

  show(FIRST, SECOND)
  fireEvent.click(screen.getByRole('button', { name: 'Back to First' }))

  expect(onBack).toHaveBeenCalledOnce()
})
