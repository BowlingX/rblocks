import { fn } from 'storybook/test'

import preview from '#.storybook/preview'

import { ShortcutsDialog } from './shortcuts-dialog.js'

const meta = preview.meta({
  title: 'App/ShortcutsDialog',
  component: ShortcutsDialog,
  parameters: {
    layout: 'fullscreen',
  },
})

/** Help dialog listing every shortcut of the catalog, opened from the logo menu or with Mod+/. */
export const Open = meta.story({
  args: {
    open: true,
    onOpenChange: fn(),
  },
})
