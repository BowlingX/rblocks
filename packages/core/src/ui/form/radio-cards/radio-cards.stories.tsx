import { Columns3, LayoutGrid, List } from 'lucide-react'

import preview from '#.storybook/preview'

import { RadioCards } from './radio-cards.js'

const layoutOptions = [
  { value: 'grid', label: 'Grid', preview: <LayoutGrid size={32} /> },
  { value: 'list', label: 'List', preview: <List size={32} /> },
  { value: 'board', label: 'Board', preview: <Columns3 size={32} /> },
] as const

const meta = preview.meta({
  title: 'UI/Form/RadioCards',
  component: RadioCards,
  decorators: [
    (Story) => (
      <div style={{ width: '26rem' }}>
        <Story />
      </div>
    ),
  ],
  args: {
    'aria-label': 'Layout',
    options: layoutOptions,
  },
})

export const Default = meta.story({
  args: { defaultValue: 'grid' },
})

export const Disabled = meta.story({
  args: { defaultValue: 'list', disabled: true },
})
