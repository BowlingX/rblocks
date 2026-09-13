import { stubClipboard } from '@rblocks/fixtures/storybook'
import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { ErrorDetails } from './error-details.js'

const writeText = fn()

const error = new TypeError(
  "Cannot read properties of undefined (reading 'map')",
)
error.stack = [
  "TypeError: Cannot read properties of undefined (reading 'map')",
  '    at ProductList (src/components/product-list.tsx:14:22)',
  '    at renderWithHooks (react-dom-client.development.js:4201:18)',
  '    at updateFunctionComponent (react-dom-client.development.js:6412:17)',
].join('\n')

const componentStack =
  '\n    at ProductList\n    at NodeRenderer\n    at PageRenderer'

const renderDetails = () => (
  <ErrorDetails error={error} componentStack={componentStack} />
)

/** Collapsed stack trace of a caught error with a copy button; the error boundaries render it. */
const meta = preview.meta({
  title: 'UI/ErrorDetails',
  parameters: { layout: 'padded' },
  beforeEach: () => {
    writeText.mockClear()
    stubClipboard(writeText)
  },
})

/** Copying includes the message, the stack and React's component stack. */
export const Default = meta.story({
  render: renderDetails,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Copy details' }))
    await expect(writeText).toHaveBeenCalledWith(
      `${error.stack}\n\nComponent stack:${componentStack}`,
    )
  },
})

export const Expanded = meta.story({
  render: renderDetails,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Stack trace' }))
    await expect(canvas.getByText(/at ProductList \(src/u)).toBeVisible()
  },
})
