import { MessageChatSquare } from '@untitledui/icons/MessageChatSquare';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const testimonialSchema = defineComponent({
  type: 'testimonial',
  treeIcon: <MessageChatSquare />,
  props: field.object({
    quote: field.richtext({
      label: 'Quote',
      nodeClasses: {
        paragraph:
          'text-xl font-medium leading-8 text-gray-900 sm:text-2xl sm:leading-9 whitespace-pre-wrap break-words',
      },
    }),
    authorName: field.string({ label: 'Author Name' }),
    authorRole: field.string({ label: 'Author Role' }),
    authorImage: field.string({ label: 'Author Image URL' }),
    companyLogo: field.string({ label: 'Company Logo URL' }),
  }),
});

export type TestimonialProps = PropsOf<typeof testimonialSchema>;
