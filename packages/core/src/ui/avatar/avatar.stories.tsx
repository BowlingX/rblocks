import preview from '#.storybook/preview'

import { Avatar } from './avatar.js'

/**
 * Avatar component for displaying user profile images with fallback support.
 */
const meta = preview.meta({
  title: 'UI/Avatar',
  component: Avatar,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg', 'xl'],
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

const SIZES = ['sm', 'md', 'lg', 'xl'] as const

const SIZE_ROW = { display: 'flex', gap: '1rem', alignItems: 'center' }

/**
 * All avatar sizes
 */
export const AllSizes = meta.story({
  render: () => (
    <div style={SIZE_ROW}>
      {SIZES.map((size) => (
        <Avatar key={size} size={size} fallback={size.toUpperCase()} />
      ))}
    </div>
  ),
})

/**
 * All sizes with images
 */
export const AllSizesWithImages = meta.story({
  render: () => (
    <div style={SIZE_ROW}>
      {SIZES.map((size) => (
        <Avatar
          key={size}
          size={size}
          src={`https://i.pravatar.cc/150?u=${size}`}
          alt={`${size} user`}
        />
      ))}
    </div>
  ),
})
