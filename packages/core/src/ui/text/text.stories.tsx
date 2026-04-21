import type { Meta, StoryObj } from '@storybook/react-vite'

import { Text } from './text.js'

/**
 * Typography component for rendering text with consistent styling.
 * Automatically selects the appropriate HTML element based on variant.
 */
const meta: Meta<typeof Text> = {
  title: 'UI/Text',
  component: Text,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof Text>

/**
 * All text variants from heading to monospace
 */
export const AllVariants: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <Text variant="heading1">Heading 1 — Page Title</Text>
      <Text variant="heading2">Heading 2 — Section Title</Text>
      <Text variant="heading3">Heading 3 — Subsection Title</Text>

      <hr />

      <Text variant="body">Body — Default paragraph text</Text>
      <Text variant="body" bold>
        Body Bold — Emphasized paragraph text
      </Text>
      <Text variant="secondary">Secondary — Muted helper text</Text>
      <Text variant="success">Success — Confirmation message</Text>
      <Text variant="error">Error — Something went wrong</Text>

      <hr />

      <Text variant="mono">Mono — console.log(&quot;code&quot;)</Text>
      <Text variant="mono-secondary">Mono Secondary — // comment</Text>

      <hr />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <Text variant="body" size="sm">
          Body Small — 14px
        </Text>
        <Text variant="body" size="base">
          Body Base — 16px
        </Text>
        <Text variant="body" size="lg">
          Body Large — 18px
        </Text>
      </div>

      <hr />

      <div style={{ maxWidth: '200px' }}>
        <Text truncate>
          Truncated text that overflows its container and shows an ellipsis
        </Text>
      </div>
    </div>
  ),
}
