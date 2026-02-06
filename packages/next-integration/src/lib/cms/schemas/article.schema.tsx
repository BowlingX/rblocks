import { File } from 'lucide-react';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const articleSchema = defineComponent({
  type: 'article',
  treeIcon: <File />,
  props: field.object({
    content: field.richtext({
      label: 'Content',
    }),
  }),
});

export type ArticleProps = PropsOf<typeof articleSchema>;
