import { useCallback, useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'
import { Field } from '#ui/form/field'
import { Input } from '#ui/form/input'
import { framelessPanels, Panel } from '#ui/panel'
import { Popover } from '#ui/popover'

import { PopoverStackBack } from './popover-stack-back.js'
import { PopoverStackLayer } from './popover-stack-layer.js'
import { PopoverStack } from './popover-stack.js'

const meta = preview.meta({
  title: 'UI/PopoverStack',
  component: PopoverStack,
})

interface Step {
  label: string
  fields: readonly string[]
  /** Adds ten fields at a time with a button of its own. */
  grows?: boolean
}

/** A step's fields with the next step as a page on top. */
function StepPanel({ steps }: { steps: readonly [Step, ...Step[]] }) {
  const [step, ...later] = steps
  const [next, ...rest] = later
  const [added, setAdded] = useState(0)
  const [open, setOpen] = useState(false)
  const show = useCallback(() => setOpen(true), [])
  const back = useCallback(() => setOpen(false), [])
  const fields = [
    ...step.fields,
    ...Array.from({ length: added }, (_, index) => `Item ${index + 1}`),
  ]
  return (
    <Panel.Root>
      <Panel.Header title={step.label} prefix={<PopoverStackBack />} />
      <Panel.Body gap="sm">
        {fields.map((label) => (
          <Field key={label} label={label}>
            <Input />
          </Field>
        ))}
        {step.grows && (
          <Button size="sm" onClick={() => setAdded((count) => count + 10)}>
            Add items
          </Button>
        )}
      </Panel.Body>
      {next && (
        <Panel.Footer>
          <Button variant="primary" size="sm" onClick={show}>
            Next
          </Button>
          <PopoverStackLayer open={open} label={next.label} onBack={back}>
            <StepPanel steps={[next, ...rest]} />
          </PopoverStackLayer>
        </Panel.Footer>
      )}
    </Panel.Root>
  )
}

const POPUP = {
  'aria-label': 'Steps',
  className: framelessPanels,
  style: { width: '22rem', padding: 0 },
}

const TRIGGER = <Button>Open steps</Button>

function StepsPopover({ steps }: { steps: readonly [Step, ...Step[]] }) {
  return (
    <Popover renderTrigger={TRIGGER} popupProps={POPUP}>
      <PopoverStack label={steps[0].label}>
        <StepPanel steps={steps} />
      </PopoverStack>
    </Popover>
  )
}

async function openSteps(canvasElement: HTMLElement) {
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: 'Open steps' }),
  )
  const dialog = await within(canvasElement.ownerDocument.body).findByRole(
    'dialog',
    { name: 'Steps' },
  )
  const page = (name: string) => within(dialog).findByRole('region', { name })
  const next = async (from: HTMLElement, name: string) => {
    await userEvent.click(within(from).getByRole('button', { name: 'Next' }))
    return page(name)
  }
  return { dialog, page, next }
}

const settledHeight = (dialog: HTMLElement, page: HTMLElement) =>
  waitFor(() =>
    expect(Math.abs(dialog.offsetHeight - page.offsetHeight)).toBeLessThan(4),
  )

const DETAILS = { label: 'Details', fields: ['Name', 'Location', 'Slug'] }
const PROPERTIES = { label: 'Properties', fields: ['Title'] }

/** Steps of different heights: the popup's height follows the one that shows, and going back finds it as it was left. */
export const Steps = meta.story({
  render: () => <StepsPopover steps={[DETAILS, PROPERTIES]} />,
  play: async ({ canvasElement }) => {
    const { dialog, page, next } = await openSteps(canvasElement)
    const details = await page('Details')
    const name = within(details).getByRole('textbox', { name: 'Name' })
    await userEvent.type(name, 'About us')
    await settledHeight(dialog, details)
    const tall = dialog.offsetHeight

    const properties = await next(details, 'Properties')
    await waitFor(() =>
      expect(
        within(properties).getByRole('textbox', { name: 'Title' }),
      ).toHaveFocus(),
    )
    await settledHeight(dialog, properties)
    await expect(dialog.offsetHeight).toBeLessThan(tall)
    await expect(details).toHaveAttribute('inert')

    await userEvent.click(
      within(properties).getByRole('button', { name: 'Back to Details' }),
    )
    await expect(name).toHaveValue('About us')
    await expect(
      within(details).getByRole('button', { name: 'Next' }),
    ).toHaveFocus()
    await settledHeight(dialog, details)
    await waitFor(() => expect(properties).not.toBeInTheDocument())
  },
})

const LISTS = [
  { label: 'List', fields: ['Heading'], grows: true },
] as const satisfies [Step, ...Step[]]

/** The popup grows with its page, and the page scrolls once it fills the window. */
export const GrowingContent = meta.story({
  render: () => <StepsPopover steps={LISTS} />,
  play: async ({ canvasElement }) => {
    const { dialog, page } = await openSteps(canvasElement)
    const list = await page('List')
    await settledHeight(dialog, list)
    const start = dialog.offsetHeight

    const add = within(list).getByRole('button', { name: 'Add items' })
    await userEvent.click(add)
    await settledHeight(dialog, list)
    await expect(dialog.offsetHeight).toBeGreaterThan(start)

    await userEvent.tripleClick(add)
    await waitFor(() =>
      expect(list.scrollHeight).toBeGreaterThan(list.clientHeight),
    )
    await settledHeight(dialog, list)
    await expect(dialog.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      canvasElement.ownerDocument.documentElement.clientHeight,
    )
  },
})

const NESTED = [
  { label: 'Page', fields: ['Title', 'Teaser'] },
  { label: 'Teaser', fields: ['Heading', 'Text', 'Link'] },
  { label: 'Link', fields: ['Target'] },
] as const satisfies [Step, ...Step[]]

/** Three levels, as a form with nested objects opens them; each back button names the level below, and Escape goes back too. */
export const NestedLevels = meta.story({
  render: () => <StepsPopover steps={NESTED} />,
  play: async ({ canvasElement }) => {
    const { dialog, page, next } = await openSteps(canvasElement)
    const first = await page('Page')
    const teaser = await next(first, 'Teaser')
    const link = await next(teaser, 'Link')
    await settledHeight(dialog, link)

    await userEvent.click(
      within(link).getByRole('button', { name: 'Back to Teaser' }),
    )
    await waitFor(() => expect(teaser).not.toHaveAttribute('inert'))
    await userEvent.keyboard('{Escape}')
    await settledHeight(dialog, first)
    await expect(
      within(first).queryByRole('button', { name: /^Back/u }),
    ).not.toBeInTheDocument()
  },
})
