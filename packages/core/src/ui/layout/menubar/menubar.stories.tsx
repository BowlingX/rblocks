// fallow-ignore-file code-duplication
// story demo menus kept inline for readability

import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { Logo } from '#ui/layout/logo'

import { Menubar, type MenubarMenu } from './menubar.js'

/**
 * Menubar component for application menus with keyboard navigation.
 */
const meta = preview.meta({
  title: 'UI/Layout/Menubar',
  component: Menubar,
  parameters: {
    layout: 'centered',
  },
})

const handleClick = fn()

/**
 * Default menubar with basic items
 */
export const Default = meta.story({
  args: {
    menus: [
      {
        label: 'File',
        items: [
          { label: 'New', onClick: handleClick },
          { label: 'Open', onClick: handleClick },
          { label: 'Save', onClick: handleClick },
          { label: 'Close', separator: true, onClick: handleClick },
        ],
      },
      {
        label: 'Edit',
        items: [
          { label: 'Undo', onClick: handleClick },
          { label: 'Redo', onClick: handleClick },
          { label: 'Cut', separator: true, onClick: handleClick },
          { label: 'Copy', onClick: handleClick },
          { label: 'Paste', onClick: handleClick },
        ],
      },
    ] satisfies MenubarMenu[],
  },
})

/** A menu can render content in place of its label; `label` stays its accessible name. */
export const WithTriggerSlot = meta.story({
  args: {
    menus: [
      {
        label: 'rblocks',
        trigger: <Logo size={20} />,
        items: [
          { label: 'Assets', onClick: handleClick },
          { label: 'Settings', onClick: handleClick },
          { label: 'About', separator: true, onClick: handleClick },
        ],
      },
    ] satisfies MenubarMenu[],
  },
})

/**
 * Menubar with keyboard shortcuts displayed
 */
export const WithShortcuts = meta.story({
  args: {
    menus: [
      {
        label: 'File',
        items: [
          { label: 'New', shortcut: 'Mod+N', onClick: handleClick },
          { label: 'Open', shortcut: 'Mod+O', onClick: handleClick },
          { label: 'Save', shortcut: 'Mod+S', onClick: handleClick },
          {
            label: 'Save As...',
            shortcut: 'Mod+Shift+S',
            onClick: handleClick,
          },
          {
            label: 'Close',
            shortcut: 'Mod+W',
            separator: true,
            onClick: handleClick,
          },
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
          {
            label: 'Select All',
            shortcut: 'Mod+A',
            separator: true,
            onClick: handleClick,
          },
        ],
      },
    ] satisfies MenubarMenu[],
  },
})

/**
 * Menubar with nested submenus
 */
export const WithSubmenus = meta.story({
  args: {
    menus: [
      {
        label: 'File',
        items: [
          { label: 'New', shortcut: 'Mod+N', onClick: handleClick },
          {
            label: 'Open Recent',
            items: [
              { label: 'Document 1.doc', onClick: handleClick },
              { label: 'Document 2.doc', onClick: handleClick },
              { label: 'Document 3.doc', onClick: handleClick },
              { label: 'Clear Recent', separator: true, onClick: handleClick },
            ],
          },
          { label: 'Save', shortcut: 'Mod+S', onClick: handleClick },
          {
            label: 'Export',
            separator: true,
            items: [
              { label: 'PDF', onClick: handleClick },
              { label: 'Word', onClick: handleClick },
              { label: 'HTML', onClick: handleClick },
            ],
          },
        ],
      },
      {
        label: 'View',
        items: [
          {
            label: 'Zoom',
            items: [
              { label: 'Zoom In', shortcut: 'Mod++', onClick: handleClick },
              { label: 'Zoom Out', shortcut: 'Mod+-', onClick: handleClick },
              { label: 'Reset Zoom', shortcut: 'Mod+0', onClick: handleClick },
            ],
          },
          {
            label: 'Full Screen',
            shortcut: 'Control+Meta+F',
            separator: true,
            onClick: handleClick,
          },
        ],
      },
    ] satisfies MenubarMenu[],
  },
})

/**
 * Full example with disabled items
 */
export const FullExample = meta.story({
  args: {
    menus: [
      {
        label: 'File',
        items: [
          { label: 'New Document', shortcut: 'Mod+N', onClick: handleClick },
          { label: 'New from Template...', onClick: handleClick },
          {
            label: 'Open...',
            shortcut: 'Mod+O',
            separator: true,
            onClick: handleClick,
          },
          {
            label: 'Open Recent',
            items: [
              { label: 'homepage.blocks', onClick: handleClick },
              { label: 'about-page.blocks', onClick: handleClick },
              { label: 'contact.blocks', onClick: handleClick },
            ],
          },
          {
            label: 'Save',
            shortcut: 'Mod+S',
            separator: true,
            onClick: handleClick,
          },
          {
            label: 'Save As...',
            shortcut: 'Mod+Shift+S',
            onClick: handleClick,
          },
          { label: 'Revert to Saved', disabled: true, onClick: handleClick },
          {
            label: 'Export',
            separator: true,
            items: [
              { label: 'As PDF...', onClick: handleClick },
              { label: 'As HTML...', onClick: handleClick },
              { label: 'As Image...', onClick: handleClick },
            ],
          },
          {
            label: 'Close',
            shortcut: 'Mod+W',
            separator: true,
            onClick: handleClick,
          },
        ],
      },
      {
        label: 'Edit',
        items: [
          {
            label: 'Undo',
            shortcut: 'Mod+Z',
            disabled: true,
            onClick: handleClick,
          },
          {
            label: 'Redo',
            shortcut: 'Mod+Shift+Z',
            disabled: true,
            onClick: handleClick,
          },
          {
            label: 'Cut',
            shortcut: 'Mod+X',
            separator: true,
            onClick: handleClick,
          },
          { label: 'Copy', shortcut: 'Mod+C', onClick: handleClick },
          { label: 'Paste', shortcut: 'Mod+V', onClick: handleClick },
          {
            label: 'Paste and Match Style',
            shortcut: 'Mod+Alt+Shift+V',
            onClick: handleClick,
          },
          { label: 'Delete', separator: true, onClick: handleClick },
          { label: 'Select All', shortcut: 'Mod+A', onClick: handleClick },
          {
            label: 'Find',
            separator: true,
            items: [
              { label: 'Find...', shortcut: 'Mod+F', onClick: handleClick },
              {
                label: 'Find and Replace...',
                shortcut: 'Mod+Alt+F',
                onClick: handleClick,
              },
              { label: 'Find Next', shortcut: 'Mod+G', onClick: handleClick },
              {
                label: 'Find Previous',
                shortcut: 'Mod+Shift+G',
                onClick: handleClick,
              },
            ],
          },
        ],
      },
      {
        label: 'View',
        items: [
          { label: 'Preview', shortcut: 'Mod+P', onClick: handleClick },
          {
            label: 'Zoom',
            separator: true,
            items: [
              { label: '50%', onClick: handleClick },
              { label: '75%', onClick: handleClick },
              { label: '100%', onClick: handleClick },
              { label: '125%', onClick: handleClick },
              { label: '150%', onClick: handleClick },
              { label: '200%', onClick: handleClick },
            ],
          },
          {
            label: 'Toggle Sidebar',
            shortcut: 'Mod+\\',
            separator: true,
            onClick: handleClick,
          },
          {
            label: 'Toggle Full Screen',
            shortcut: 'Control+Meta+F',
            onClick: handleClick,
          },
        ],
      },
      {
        label: 'Help',
        items: [
          { label: 'Documentation', onClick: handleClick },
          {
            label: 'Keyboard Shortcuts',
            shortcut: 'Mod+/',
            onClick: handleClick,
          },
          { label: 'About', separator: true, onClick: handleClick },
        ],
      },
    ] satisfies MenubarMenu[],
  },
})
