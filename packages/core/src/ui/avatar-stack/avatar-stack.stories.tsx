import { Bot } from 'lucide-react'
import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { AvatarStack } from './avatar-stack.js'

/**
 * Overlapping stack of user avatars with per-user accent rings and a +N
 * overflow chip, as known from collaborative editors.
 */
const meta = preview.meta({
  title: 'UI/AvatarStack',
  component: AvatarStack,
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

const ITEMS = [
  { id: 1, name: 'Ada Lovelace', color: '#b45309' },
  { id: 2, name: 'Grace Hopper', color: '#0e7490' },
  { id: 3, name: 'Alan Turing', color: '#7c3aed' },
  { id: 4, name: 'Margaret Hamilton', color: '#be123c' },
  { id: 5, name: 'Katherine Johnson', color: '#15803d' },
]

/**
 * Up to `max` avatars render side by side with their accent rings.
 */
export const Default = meta.story({
  args: {
    items: ITEMS.slice(0, 2),
    label: 'Collaborators',
  },
})

/**
 * Items beyond `max` collapse into a +N chip listing the hidden names in its
 * tooltip.
 */
export const Overflow = meta.story({
  args: {
    items: ITEMS,
    label: 'Collaborators',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const list = canvas.getByRole('list', { name: 'Collaborators' })
    await expect(within(list).getByText('+2')).toBeInTheDocument()
    await expect(within(list).getByText('G')).toBeInTheDocument()
    expect(within(list).queryByText('M')).toBeNull()
    expect(within(list).queryByText('K')).toBeNull()
  },
})

/**
 * A `badge` pins a marker to the avatar's lower corner — used for participants
 * that are not people, such as an agent acting on a user's behalf. The badge is
 * decorative; the name carries the meaning for assistive tech.
 */
export const WithBadge = meta.story({
  args: {
    items: [
      { id: 1, name: 'Ada Lovelace', color: '#b45309' },
      {
        id: 2,
        name: 'Ada Lovelace via Claude Code',
        color: '#7c3aed',
        badge: <Bot aria-hidden="true" />,
      },
    ],
    label: 'Collaborators',
    size: 'md',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('button', { name: 'Ada Lovelace via Claude Code' }),
    ).toBeInTheDocument()
    await expect(
      canvas.getByRole('button', { name: 'Ada Lovelace' }),
    ).toBeInTheDocument()
  },
})

/**
 * Client names come from open registration, so they are attacker-chosen. The
 * stack must stay laid out whatever arrives on the wire.
 */
export const HostileName = meta.story({
  args: {
    items: [
      {
        id: 1,
        name: `Ada via ${'Definitely-Official-Blocks-Client-'.repeat(3)}`,
        color: '#be123c',
        badge: <Bot aria-hidden="true" />,
      },
    ],
    label: 'Collaborators',
  },
})

/**
 * Image avatars fall back to initials while loading or on error.
 */
export const WithImages = meta.story({
  args: {
    items: [
      {
        id: 1,
        name: 'Ada Lovelace',
        color: '#b45309',
        src: 'https://i.pravatar.cc/150?u=a042581f4e29026704d',
      },
      { id: 2, name: 'Grace Hopper', color: '#0e7490' },
    ],
    label: 'Collaborators',
    size: 'md',
  },
})
