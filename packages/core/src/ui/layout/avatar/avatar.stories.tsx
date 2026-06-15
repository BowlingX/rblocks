import preview from '#.storybook/preview'

import { Avatar } from './avatar.js'

/**
 * Avatar component for displaying user profile images with fallback support.
 */
const meta = preview.meta({
  title: 'UI/Layout/Avatar',
  component: Avatar,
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
 * Default avatar with image
 */
export const Default = meta.story({
  args: {
    src: 'https://i.pravatar.cc/150?u=a042581f4e29026704d',
    alt: 'John Doe',
  },
})

/**
 * Avatar with fallback text when no image
 */
export const WithFallback = meta.story({
  args: {
    fallback: 'JD',
    alt: 'John Doe',
  },
})

/**
 * Avatar showing auto-generated fallback from alt text
 */
export const AutoFallback = meta.story({
  args: {
    alt: 'John Doe',
  },
})

/**
 * All avatar sizes
 */
export const AllSizes = meta.story({
  render: () => (
    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
      <Avatar size="sm" fallback="SM" alt="Small" />
      <Avatar size="md" fallback="MD" alt="Medium" />
      <Avatar size="lg" fallback="LG" alt="Large" />
    </div>
  ),
})

/**
 * All sizes with images
 */
export const AllSizesWithImages = meta.story({
  render: () => (
    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
      <Avatar
        size="sm"
        src="https://i.pravatar.cc/150?u=small"
        alt="Small User"
      />
      <Avatar
        size="md"
        src="https://i.pravatar.cc/150?u=medium"
        alt="Medium User"
      />
      <Avatar
        size="lg"
        src="https://i.pravatar.cc/150?u=large"
        alt="Large User"
      />
    </div>
  ),
})
