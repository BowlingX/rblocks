import type { Decorator } from '@storybook/react-vite'

const cardWidth = { width: 420 }

export const withAuthCardWidth: Decorator = (Story) => (
  <div style={cardWidth}>
    <Story />
  </div>
)
