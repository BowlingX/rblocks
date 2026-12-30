import { useState } from 'react'

import { Ellipsis } from 'lucide-react'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { IFrame } from '#frame'
import { Button } from '#ui/button'
import { IconButton } from '#ui/icon-button'
import { Panel } from '#ui/panel'

import { Popover } from './popover.js'

/**
 * A popover component for displaying interactive content in a floating panel.
 */
const meta = preview.meta({
  title: 'UI/Popover',
  component: Popover,
})

/**
 * Basic popover with a button trigger, title, and description.
 */
export const Default = meta.story({
  args: {
    renderTrigger: <Button>Open Popover</Button>,
    title: 'Settings',
    description: 'Configure your preferences',
    children: <p>Popover content goes here.</p>,
  },
})

/** An icon-only trigger names itself through a tooltip on hover and focus. */
export const TriggerTooltip = meta.story({
  args: {
    renderTrigger: <IconButton aria-label="More" />,
    triggerContent: <Ellipsis />,
    tooltip: 'More',
    title: 'More options',
    children: <p>Popover content goes here.</p>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.hover(canvas.getByRole('button', { name: 'More' }))
    await body.findByText('More', {}, { timeout: 3000 })
    await userEvent.click(canvas.getByRole('button', { name: 'More' }))
    await expect(await body.findByRole('dialog')).toHaveTextContent(
      'Popover content goes here.',
    )
  },
})

const FRAME_STYLE = { position: 'static', height: 160 } as const

/** A press in a frame of the page closes the popover, as one anywhere else outside it does. */
export const PressInFrame = meta.story({
  args: {
    renderTrigger: <Button>Open Popover</Button>,
    children: <p>Popover content goes here.</p>,
  },
  render: (args) => (
    <>
      <Popover {...args} />
      <IFrame surface="preview" interactive style={FRAME_STYLE}>
        <input aria-label="Name" />
      </IFrame>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const frame = canvas.getByTitle<HTMLIFrameElement>('document preview')
    const input = await waitFor(() =>
      within(frame.contentDocument!.body).getByLabelText('Name'),
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Open Popover' }))
    const popup = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
    )
    fireEvent.pointerDown(input)
    await waitFor(() => expect(popup).not.toBeInTheDocument())
  },
})

/**
 * Popover without title or description, showing only content.
 */
export const ContentOnly = meta.story({
  args: {
    renderTrigger: <Button>Click me</Button>,
    children: (
      <>
        <span>Option 1</span>
        <span>Option 2</span>
        <span>Option 3</span>
      </>
    ),
  },
})

/**
 * Popover hosting a Panel — the popup drops its own padding so the Panel
 * (with its own header/body/footer) sits flush against the popup chrome.
 * The popup gets an `aria-label` so the dialog has an accessible name even
 * though the visible title lives inside `Panel.Header` (no `PopoverTitle`).
 */
export const PanelInside = meta.story({
  args: {
    renderTrigger: <Button>Open panel</Button>,
    popupProps: {
      'aria-label': 'Document settings',
      style: { padding: 0, minWidth: 0, maxWidth: 'none' },
    },
    children: (
      <Panel.Root style={{ border: 'none' }}>
        <Panel.Header title="Document settings" />
        <Panel.Body>
          <p style={{ margin: 0 }}>
            Panel body content goes here. The popup chrome (border, radius,
            shadow) wraps this Panel without producing a double border.
          </p>
        </Panel.Body>
        <Panel.Footer>
          <Button variant="ghost" size="sm">
            Cancel
          </Button>
          <Button variant="primary" size="sm">
            Save
          </Button>
        </Panel.Footer>
      </Panel.Root>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = await canvas.findByRole('button', { name: /open panel/iu })
    await userEvent.click(trigger)

    const dialog = await within(document.body).findByRole('dialog', {
      name: /document settings/iu,
    })
    expect(dialog).toBeInTheDocument()
    expect(
      await within(dialog).findByText('Document settings'),
    ).toBeInTheDocument()
    expect(
      await within(dialog).findByRole('button', { name: /save/iu }),
    ).toBeInTheDocument()
  },
})

/** A popover mounted open still animates in. */
export const MountedOpen = meta.story({
  render: function Render() {
    const [shown, setShown] = useState(false)
    return shown ? (
      <Popover open trigger="Trigger" title="Opened on mount">
        Content
      </Popover>
    ) : (
      <Button onClick={() => setShown(true)}>Show</Button>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const doc = canvasElement.ownerDocument
    let entered = false
    const observer = new MutationObserver(() => {
      entered ||= doc.querySelector('[data-starting-style]') !== null
    })
    observer.observe(doc.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-starting-style'],
    })
    await userEvent.click(canvas.getByRole('button', { name: 'Show' }))
    await within(doc.body).findByText('Opened on mount')
    await waitFor(() => expect(entered).toBe(true))
    observer.disconnect()
  },
})
