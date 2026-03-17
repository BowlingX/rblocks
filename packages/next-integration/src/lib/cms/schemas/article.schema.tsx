import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { File } from 'lucide-react'

export const articleSchema = defineComponent({
  type: 'article',
  displayLabel: 'Article',
  treeIcon: <File />,
  defaultValues: () => ({
    content: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Article Title' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Start writing your article here...' },
          ],
        },
      ],
    },
  }),
  props: field.object({
    content: field.richtext({
      label: 'Content',
    }),
  }),
})

export type ArticleProps = PropsOf<typeof articleSchema>
