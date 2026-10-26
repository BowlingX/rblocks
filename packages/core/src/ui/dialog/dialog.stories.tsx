import { Fragment, useEffect, useState } from 'react'

import { X } from 'lucide-react'
import { flushSync } from 'react-dom'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { waitForFocusWithin } from '#ui/__fixtures__/wait-for-focus.js'
import { Button } from '#ui/button'
import { IconButton } from '#ui/icon-button'
import { Text } from '#ui/text'

import { Dialog, useDialogSubject } from './index.js'

const meta = preview.meta({
  title: 'UI/Dialog',
  component: Dialog.Root,
})

export const Default = meta.story({
  render: () => (
    <Dialog.Root>
      <Dialog.Trigger render={<Button>Open dialog</Button>} />
      <Dialog.Window>
        <Dialog.Header title="Confirm action" />
        <Dialog.Body>
          <Text>Are you sure you want to do this?</Text>
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close render={<Button variant="ghost">Cancel</Button>} />
          <Dialog.Close render={<Button variant="primary">Confirm</Button>} />
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  ),
})

function ControlledStory() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open from outside</Button>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Window>
          <Dialog.Header title="Controlled dialog" />
          <Dialog.Body>
            <Text>
              This dialog&apos;s open state lives in the parent component.
            </Text>
          </Dialog.Body>
          <Dialog.Footer>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Close
            </Button>
          </Dialog.Footer>
        </Dialog.Window>
      </Dialog.Root>
    </>
  )
}

export const ControlledOpen = meta.story({
  render: () => <ControlledStory />,
})

async function openDialog(canvasElement: HTMLElement, name: string) {
  await userEvent.click(within(canvasElement).getByRole('button'))
  return within(canvasElement.ownerDocument.body).findByRole('dialog', {
    name,
  })
}

/** `Dialog.Banner` spans the full width above the padded body and doubles as the dialog's accessible description. */
export const WithBanner = meta.story({
  render: () => (
    <Dialog.Root>
      <Dialog.Trigger render={<Button>Open dialog</Button>} />
      <Dialog.Window size="md">
        <Dialog.Header title="API token created" />
        <Dialog.Banner variant="warning">
          Copy the token now. It is shown only once.
        </Dialog.Banner>
        <Dialog.Body>
          <Text>tok_3f9a2c7e51b84d06</Text>
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close render={<Button variant="primary">Done</Button>} />
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  ),
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement, 'API token created')
    await expect(dialog).toHaveAccessibleDescription(
      'Copy the token now. It is shown only once.',
    )
    await expect(within(dialog).queryByRole('alert')).toBeNull()
  },
})

export const WithCloseInHeader = meta.story({
  render: () => (
    <Dialog.Root>
      <Dialog.Trigger render={<Button>Open dialog</Button>} />
      <Dialog.Window>
        <Dialog.Header
          title="Settings"
          suffix={
            <Dialog.Close
              render={
                <IconButton variant="ghost" size="sm" aria-label="Close dialog">
                  <X />
                </IconButton>
              }
            />
          }
        />
        <Dialog.Body>
          <Text>Use the icon in the header to dismiss the dialog.</Text>
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close render={<Button variant="primary">Done</Button>} />
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  ),
})

/**
 * The nested dialog renders its own backdrop above the parent: the parent
 * recedes behind it and a click outside the nested popup closes only that one.
 */
export const Nested = meta.story({
  render: () => (
    <Dialog.Root>
      <Dialog.Trigger render={<Button>Open parent</Button>} />
      <Dialog.Window size="lg">
        <Dialog.Header title="Parent dialog" />
        <Dialog.Body>
          <Dialog.Root>
            <Dialog.Trigger
              render={<Button variant="primary">Open nested</Button>}
            />
            <Dialog.Window>
              <Dialog.Header title="Nested dialog" />
              <Dialog.Body>
                <Text>
                  The parent stays visible behind the backdrop of this dialog.
                </Text>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.Close
                  render={<Button variant="ghost">Close nested</Button>}
                />
              </Dialog.Footer>
            </Dialog.Window>
          </Dialog.Root>
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close
            render={<Button variant="ghost">Close parent</Button>}
          />
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await userEvent.click(canvas.getByRole('button', { name: 'Open parent' }))
    await userEvent.click(
      await body.findByRole('button', { name: 'Open nested' }),
    )
    await body.findByRole('dialog', { name: 'Nested dialog' })

    const parent = body.getByRole('dialog', {
      name: 'Parent dialog',
      hidden: true,
    })
    const rect = parent.getBoundingClientRect()
    const outside = canvasElement.ownerDocument.elementFromPoint(
      rect.left + 8,
      rect.top + rect.height / 2,
    )
    await expect(parent.contains(outside)).toBe(false)

    await userEvent.click(outside!)
    await waitFor(() =>
      expect(
        body.queryByRole('dialog', { name: 'Nested dialog' }),
      ).not.toBeInTheDocument(),
    )
    await expect(parent).toBeInTheDocument()
  },
})

export const Granular = meta.story({
  render: () => (
    <Dialog.Root>
      <Dialog.Trigger render={<Button>Open granular</Button>} />
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Popup size="lg">
          <Dialog.Header title="Granular composition" />
          <Dialog.Body>
            <Text>Compose Portal, Backdrop, and Popup yourself.</Text>
          </Dialog.Body>
          <Dialog.Footer>
            <Dialog.Close render={<Button variant="ghost">Close</Button>} />
          </Dialog.Footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  ),
})

function SubjectStory() {
  const dialog = useDialogSubject<string>()
  return (
    <>
      <Button onClick={() => dialog.show('Alpha')}>Open Alpha</Button>
      <Button onClick={() => dialog.show('Beta')}>Open Beta</Button>
      <Dialog.Root
        open={dialog.open}
        onOpenChange={dialog.onOpenChange}
        onOpenChangeComplete={dialog.onOpenChangeComplete}
      >
        <Dialog.Window>
          <Dialog.Header title={`Subject ${dialog.subject ?? ''}`} />
          <Dialog.Body>
            <Text>The subject stays visible while the dialog closes.</Text>
          </Dialog.Body>
          <Dialog.Footer>
            <Button variant="ghost" onClick={dialog.close}>
              Cancel
            </Button>
          </Dialog.Footer>
        </Dialog.Window>
      </Dialog.Root>
    </>
  )
}

/** `useDialogSubject` keeps the item until the close transition finished. */
export const SubjectDialog = meta.story({
  render: () => <SubjectStory />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Open Alpha' }))
    const popup = await body.findByRole('dialog')
    await expect(popup).toHaveTextContent('Subject Alpha')

    await userEvent.click(body.getByRole('button', { name: 'Cancel' }))
    await expect(popup).toHaveTextContent('Subject Alpha')
    await waitFor(() => expect(popup).not.toBeInTheDocument())

    await userEvent.click(canvas.getByRole('button', { name: 'Open Beta' }))
    await expect(await body.findByRole('dialog')).toHaveTextContent(
      'Subject Beta',
    )
  },
})

function LoadsOnOpen() {
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => flushSync(() => setLoaded(true)))
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <Fragment key={loaded ? 'loaded' : 'loading'}>
      <Dialog.Header title="Move item" />
      <Dialog.Body>
        {loaded ? <Text>Choose where the item goes.</Text> : <Dialog.Loading />}
      </Dialog.Body>
      <Dialog.Footer>
        <Dialog.Close render={<Button variant="ghost">Cancel</Button>} />
      </Dialog.Footer>
    </Fragment>
  )
}

/** A dialog that opens on `Dialog.Loading` focuses itself, so focus stays inside when the content replaces the placeholder before the next frame. */
export const OpensWhileLoading = meta.story({
  render: () => (
    <Dialog.Root>
      <Dialog.Trigger render={<Button>Open dialog</Button>} />
      <Dialog.Window>
        <LoadsOnOpen />
      </Dialog.Window>
    </Dialog.Root>
  ),
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement, 'Move item')
    await within(dialog).findByText('Choose where the item goes.')
    await waitForFocusWithin(dialog)
  },
})
