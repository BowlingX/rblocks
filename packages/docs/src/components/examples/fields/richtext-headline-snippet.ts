import { field } from '@rblocks/core/schema'

export const headline = field
  .richtext({
    label: 'Headline',
    singleBlock: { tag: 'heading' },
    features: ['tags', 'separator', 'bold', 'highlight'],
  })
  .default({
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'Only headlines allowed.' }],
      },
    ],
  })
