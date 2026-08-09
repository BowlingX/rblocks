// fallow-ignore-file code-duplication
// story demo menus kept inline for readability

import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { Logo } from '#ui/layout/logo'

import { Menubar } from './menubar.js'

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
    ],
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
    ],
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
          { label: 'New', shortcut: '⌘N', onClick: handleClick },
          { label: 'Open', shortcut: '⌘O', onClick: handleClick },
          { label: 'Save', shortcut: '⌘S', onClick: handleClick },
          { label: 'Save As...', shortcut: '⇧⌘S', onClick: handleClick },
          {
            label: 'Close',
            shortcut: '⌘W',
            separator: true,
            onClick: handleClick,
          },
        ],
      },
      {
        label: 'Edit',
        items: [
          { label: 'Undo', shortcut: '⌘Z', onClick: handleClick },
          { label: 'Redo', shortcut: '⇧⌘Z', onClick: handleClick },
          {
            label: 'Cut',
            shortcut: '⌘X',
            separator: true,
            onClick: handleClick,
          },
          { label: 'Copy', shortcut: '⌘C', onClick: handleClick },
          { label: 'Paste', shortcut: '⌘V', onClick: handleClick },
          {
            label: 'Select All',
            shortcut: '⌘A',
            separator: true,
            onClick: handleClick,
          },
        ],
      },
    ],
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
          { label: 'New', shortcut: '⌘N', onClick: handleClick },
          {
            label: 'Open Recent',
            items: [
              { label: 'Document 1.doc', onClick: handleClick },
              { label: 'Document 2.doc', onClick: handleClick },
              { label: 'Document 3.doc', onClick: handleClick },
              { label: 'Clear Recent', separator: true, onClick: handleClick },
            ],
          },
          { label: 'Save', shortcut: '⌘S', onClick: handleClick },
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
              { label: 'Zoom In', shortcut: '⌘+', onClick: handleClick },
              { label: 'Zoom Out', shortcut: '⌘-', onClick: handleClick },
              { label: 'Reset Zoom', shortcut: '⌘0', onClick: handleClick },
            ],
          },
          {
            label: 'Full Screen',
            shortcut: '⌃⌘F',
            separator: true,
            onClick: handleClick,
          },
        ],
      },
    ],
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
          { label: 'New Document', shortcut: '⌘N', onClick: handleClick },
          { label: 'New from Template...', onClick: handleClick },
          {
            label: 'Open...',
            shortcut: '⌘O',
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
            shortcut: '⌘S',
            separator: true,
            onClick: handleClick,
          },
          { label: 'Save As...', shortcut: '⇧⌘S', onClick: handleClick },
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
            shortcut: '⌘W',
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
            shortcut: '⌘Z',
            disabled: true,
            onClick: handleClick,
          },
          {
            label: 'Redo',
            shortcut: '⇧⌘Z',
            disabled: true,
            onClick: handleClick,
          },
          {
            label: 'Cut',
            shortcut: '⌘X',
            separator: true,
            onClick: handleClick,
          },
          { label: 'Copy', shortcut: '⌘C', onClick: handleClick },
          { label: 'Paste', shortcut: '⌘V', onClick: handleClick },
          {
            label: 'Paste and Match Style',
            shortcut: '⌥⇧⌘V',
            onClick: handleClick,
          },
          { label: 'Delete', separator: true, onClick: handleClick },
          { label: 'Select All', shortcut: '⌘A', onClick: handleClick },
          {
            label: 'Find',
            separator: true,
            items: [
              { label: 'Find...', shortcut: '⌘F', onClick: handleClick },
              {
                label: 'Find and Replace...',
                shortcut: '⌥⌘F',
                onClick: handleClick,
              },
              { label: 'Find Next', shortcut: '⌘G', onClick: handleClick },
              { label: 'Find Previous', shortcut: '⇧⌘G', onClick: handleClick },
            ],
          },
        ],
      },
      {
        label: 'View',
        items: [
          { label: 'Preview', shortcut: '⌘P', onClick: handleClick },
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
            shortcut: '⌘\\',
            separator: true,
            onClick: handleClick,
          },
          {
            label: 'Toggle Full Screen',
            shortcut: '⌃⌘F',
            onClick: handleClick,
          },
        ],
      },
      {
        label: 'Help',
        items: [
          { label: 'Documentation', onClick: handleClick },
          { label: 'Keyboard Shortcuts', shortcut: '⌘/', onClick: handleClick },
          { label: 'About', separator: true, onClick: handleClick },
        ],
      },
    ],
  },
})
