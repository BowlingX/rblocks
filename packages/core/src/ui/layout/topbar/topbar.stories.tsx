import preview from '#.storybook/preview'
import { Avatar } from '#ui/avatar'
import { Menubar } from '#ui/layout/menubar'

import { demoMenus, publishActions } from '../demo-menus.story-fixtures.js'
import { Topbar } from './topbar.js'

const logo = <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>Logo</span>

/**
 * Topbar component for the CMS editor header.
 */
const meta = preview.meta({
  title: 'UI/Layout/Topbar',
  component: Topbar,
  parameters: {
    layout: 'fullscreen',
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
 * Default topbar with just a placeholder
 */
export const Default = meta.story({
  args: {
    menubar: logo,
    trailing: <Avatar fallback="JD" size="sm" />,
  },
})

/**
 * Topbar with center actions
 */
export const WithActions = meta.story({
  args: {
    menubar: logo,
    actions: publishActions,
    trailing: <Avatar fallback="JD" size="sm" />,
  },
})

/**
 * Complete topbar with menubar
 */
export const Complete = meta.story({
  args: {
    menubar: <Menubar menus={demoMenus} />,
    actions: publishActions,
    trailing: (
      <Avatar
        src="https://i.pravatar.cc/150?u=editor"
        alt="John Doe"
        size="sm"
      />
    ),
  },
})
