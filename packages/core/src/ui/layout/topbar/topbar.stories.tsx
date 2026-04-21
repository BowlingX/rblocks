// fallow-ignore-file code-duplication
// story demo menus kept inline for readability

import type { Meta, StoryObj } from '@storybook/react-vite'

import { fn } from 'storybook/test'

import { Button } from '#ui/button'
import { Avatar } from '#ui/layout/avatar'
import { Menubar } from '#ui/layout/menubar'

import { Topbar } from './topbar.js'

/**
 * Topbar component for the CMS editor header.
 */
const meta: Meta<typeof Topbar> = {
  title: 'UI/Layout/Topbar',
  component: Topbar,
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta

type Story = StoryObj<typeof Topbar>

const handleClick = fn()

const defaultMenus = [
  {
    label: 'File',
    items: [
      { label: 'New', shortcut: '⌘N', onClick: handleClick },
      { label: 'Open', shortcut: '⌘O', onClick: handleClick },
      { label: 'Save', shortcut: '⌘S', onClick: handleClick },
    ],
  },
  {
    label: 'Edit',
    items: [
      { label: 'Undo', shortcut: '⌘Z', onClick: handleClick },
      { label: 'Redo', shortcut: '⇧⌘Z', onClick: handleClick },
    ],
  },
]

/**
 * Default topbar with just a placeholder
 */
export const Default: Story = {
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
}

/**
 * Topbar with center actions
 */
export const WithActions: Story = {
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
}

/**
 * Complete topbar with menubar
 */
export const Complete: Story = {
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
}
