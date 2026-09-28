// fallow-ignore-file code-duplication
// story demo menus kept inline for readability

import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { Avatar } from '#ui/avatar'
import { Button } from '#ui/button'
import { Menubar, type MenubarMenu } from '#ui/layout/menubar'

import { Topbar } from './topbar.js'

/**
 * Topbar component for the CMS editor header.
 */
const meta = preview.meta({
  title: 'UI/Layout/Topbar',
  component: Topbar,
  parameters: {
    layout: 'fullscreen',
  },
})

const handleClick = fn()

const defaultMenus: MenubarMenu[] = [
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
    ],
  },
]

/**
 * Default topbar with just a placeholder
 */
export const Default = meta.story({
  args: {
    menubar: (
      <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>Logo</span>
    ),
    trailing: <Avatar fallback="JD" size="sm" />,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '200px' }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Topbar with center actions
 */
export const WithActions = meta.story({
  args: {
    menubar: (
      <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>Logo</span>
    ),
    actions: (
      <>
        <Button size="sm" variant="ghost">
          Preview
        </Button>
        <Button size="sm" variant="primary">
          Publish
        </Button>
      </>
    ),
    trailing: <Avatar fallback="JD" size="sm" />,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '200px' }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Complete topbar with menubar
 */
export const Complete = meta.story({
  args: {
    menubar: <Menubar menus={defaultMenus} />,
    actions: (
      <>
        <Button size="sm" variant="ghost">
          Preview
        </Button>
        <Button size="sm" variant="primary">
          Publish
        </Button>
      </>
    ),
    trailing: (
      <Avatar
        src="https://i.pravatar.cc/150?u=editor"
        alt="John Doe"
        size="sm"
      />
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '200px' }}>
        <Story />
      </div>
    ),
  ],
})
