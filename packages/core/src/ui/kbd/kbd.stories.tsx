import preview from '#.storybook/preview'

import { Kbd, KbdGroup, Shortcut } from './index.js'

/**
 * Key caps for keyboard shortcuts. `Shortcut` formats a binding such as
 * `Mod+Shift+Z` for the viewer's platform: symbols on macOS, key names on
 * Windows and Linux.
 */
const meta = preview.meta({
  title: 'UI/Kbd',
  component: Kbd,
  parameters: {
    layout: 'centered',
  },
})

/** A single key. */
export const Default = meta.story({
  args: {
    children: 'Esc',
  },
})

/** Several keys pressed together. */
export const Group = meta.story({
  render: () => (
    <KbdGroup>
      <Kbd>Ctrl</Kbd>
      <Kbd>B</Kbd>
    </KbdGroup>
  ),
})

/** Bindings from the shortcut catalog, formatted for the current platform. */
export const PlatformShortcut = meta.story({
  render: () => (
    <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
      <Shortcut keys="Mod+Shift+Z" />
      <Shortcut keys="Mod+Alt+C" />
      <Shortcut keys="Backspace" />
      <Shortcut keys="ArrowLeft" />
    </div>
  ),
})
