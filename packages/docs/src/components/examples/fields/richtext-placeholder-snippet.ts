import { field } from '@rblocks/core/schema'

export const summary = field.richtext({
  label: 'Summary',
  placeholder: 'Summarise the article in a sentence…',
  singleBlock: { tag: 'paragraph' },
  features: ['bold', 'italic'],
})
