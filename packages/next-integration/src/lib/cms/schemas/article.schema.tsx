import { defineComponent, field, type PropsOf } from '@rblocks/core/schema/cms'
import { File } from 'lucide-react'

export const articleSchema = defineComponent({
  type: 'article',
  treeIcon: <File />,
  props: field.object({
    content: field.richtext({
      label: 'Content',
    }),
  }),
})

export type ArticleProps = PropsOf<typeof articleSchema>
