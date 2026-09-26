import { expect, screen } from 'storybook/test'

import preview from '#.storybook/preview'

import { UserBadge } from './user-badge.js'

/**
 * Avatar paired with a referenced user's display name, used in data-grid cells
 * (history, publish operations, trash) and summaries. Falls back to a raw label
 * when the user profile can't be resolved.
 */
const meta = preview.meta({
  title: 'UI/UserBadge',
  component: UserBadge,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
    },
  },
})

/**
 * Resolved profile with name and avatar image.
 */
export const Default = meta.story({
  args: {
    user: {
      name: 'Ada Lovelace',
      image: 'https://i.pravatar.cc/150?u=ada',
    },
  },
})

/**
 * No image — the avatar falls back to the name's initial.
 */
export const NameOnly = meta.story({
  args: {
    user: { name: 'Grace Hopper' },
  },
})

/**
 * Unresolved user — renders the fallback label (e.g. a raw id).
 */
export const Fallback = meta.story({
  args: {
    user: null,
    fallbackLabel: 'system-user-id',
  },
  play: async () => {
    await expect(screen.getByText('system-user-id')).toBeInTheDocument()
  },
})

/** A machine client gets a bot badge and a screen reader label. */
export const Machine = meta.story({
  args: {
    user: { name: 'Nightly importer', kind: 'machine' },
  },
  play: async () => {
    await expect(screen.getByText('Nightly importer')).toBeInTheDocument()
    await expect(screen.getByText('Machine client')).toBeInTheDocument()
    await expect(
      screen.getByTitle('Nightly importer (machine client)'),
    ).toBeInTheDocument()
  },
})

/** A person acting through an OAuth client, such as an MCP connector. */
export const ViaClient = meta.story({
  args: {
    user: { name: 'Ada Lovelace', kind: 'user' },
    via: 'Claude',
  },
  play: async () => {
    await expect(screen.getByText('via Claude')).toBeInTheDocument()
  },
})

/**
 * Nothing to show — renders empty when there is neither a name nor a fallback.
 */
export const Empty = meta.story({
  args: {
    user: null,
    fallbackLabel: null,
  },
})
