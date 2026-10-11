import { useState } from 'react'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'
import { surfaceBody } from '#ui/surface'
import { Text } from '#ui/text'

import { SideDrawer, type SideDrawerProps } from './side-drawer.js'

function DrawerDemo(props: Pick<SideDrawerProps, 'variant'>) {
  const [open, setOpen] = useState(true)
  const [container, setContainer] = useState<HTMLElement | null>(null)
  return (
    <div
      ref={setContainer}
      style={{ position: 'relative', height: '100vh', padding: '1rem' }}
    >
      <Button onClick={() => setOpen(true)}>Open details</Button>
      <SideDrawer
        {...props}
        open={open}
        onOpenChange={setOpen}
        container={container}
        title="Item details"
        footer={<Button size="sm">Save</Button>}
      >
        <div className={surfaceBody()}>
          <Text>Fields of the selected item.</Text>
        </div>
      </SideDrawer>
    </div>
  )
}

/**
 * A panel sliding in from the end edge. The permanent variant sits over the content without a backdrop, so the page stays usable; the modal variant adds a backdrop and traps focus.
 */
const meta = preview.meta({
  title: 'UI/SideDrawer',
  parameters: { layout: 'fullscreen' },
})

export const Permanent = meta.story({
  render: () => <DrawerDemo variant="permanent" />,
})

export const Modal = meta.story({
  render: () => <DrawerDemo variant="modal" />,
})
