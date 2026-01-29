import { File06 } from '@untitledui/icons/File06';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const articleSchema = defineComponent({
  type: 'article',
  treeIcon: <File06 />,
  props: field.object({
    content: field.richtext({
      label: 'Content',
    }),
  }),
});

export type ArticleProps = PropsOf<typeof articleSchema>;
