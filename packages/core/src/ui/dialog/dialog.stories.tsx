import { useState } from 'react'

import { X } from 'lucide-react'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'
import { IconButton } from '#ui/icon-button'
import { Text } from '#ui/text'

import { Dialog } from './index.js'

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

export const Nested = meta.story({
  render: () => (
    <Dialog.Root>
      <Dialog.Trigger render={<Button>Open parent</Button>} />
      <Dialog.Window>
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
                  Base UI suppresses the child backdrop so the parent stays
                  visible behind this one.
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
