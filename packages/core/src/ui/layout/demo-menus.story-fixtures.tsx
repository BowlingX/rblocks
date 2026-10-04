import { fn } from 'storybook/test'

import type { MenubarMenu } from '#ui/layout/menubar'

import { Button } from '#ui/button'

const handleClick = fn()

export const demoMenus: MenubarMenu[] = [
  {
    label: 'File',
    items: [
      { label: 'New', shortcut: 'Mod+N', onClick: handleClick },
      { label: 'Open', shortcut: 'Mod+O', onClick: handleClick },
      { label: 'Save', shortcut: 'Mod+S', onClick: handleClick },
    ],
  },
  {
    label: 'Edit',
    items: [
      { label: 'Undo', shortcut: 'Mod+Z', onClick: handleClick },
      { label: 'Redo', shortcut: 'Mod+Shift+Z', onClick: handleClick },
      {
        label: 'Cut',
        shortcut: 'Mod+X',
        separator: true,
        onClick: handleClick,
      },
      { label: 'Copy', shortcut: 'Mod+C', onClick: handleClick },
      { label: 'Paste', shortcut: 'Mod+V', onClick: handleClick },
    ],
  },
  {
    label: 'View',
    items: [
      { label: 'Preview', shortcut: 'Mod+P', onClick: handleClick },
      { label: 'Toggle Sidebar', shortcut: 'Mod+\\', onClick: handleClick },
    ],
  },
]

export const publishActions = (
  <>
    <Button size="sm" variant="ghost">
      Preview
    </Button>
    <Button size="sm" variant="primary">
      Publish
    </Button>
  </>
)
