import { Trash2 } from 'lucide-react'
import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { Menu } from './index.js'

const onSelect = fn()

const meta = preview.meta({
  title: 'UI/Menu',
  component: Menu.Root,
  beforeEach: () => {
    onSelect.mockClear()
  },
})

/** Items, a shortcut hint, a separator and a destructive item. */
export const Default = meta.story({
  render: () => (
    <Menu.Root>
      <Menu.Trigger render={<Button>Open menu</Button>} />
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.Item shortcut="Mod+E" onClick={() => onSelect('edit')}>
              Edit
            </Menu.Item>
            <Menu.Item onClick={() => onSelect('duplicate')}>
              Duplicate
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item
              icon={<Trash2 />}
              tone="destructive"
              onClick={() => onSelect('delete')}
            >
              Delete
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Open menu' }))
    await userEvent.click(await body.findByRole('menuitem', { name: 'Delete' }))
    await expect(onSelect).toHaveBeenCalledWith('delete')
  },
})
