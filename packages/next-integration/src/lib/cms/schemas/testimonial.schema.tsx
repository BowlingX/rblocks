import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { MessageSquare } from 'lucide-react'

export const testimonialSchema = defineComponent({
  type: 'testimonial',
  displayLabel: 'Testimonial',
  treeIcon: <MessageSquare />,
  defaultValues: () => ({
    authorName: 'Jane Doe',
    authorRole: 'Product Manager',
    authorImage: '',
    companyLogo: '',
  }),
  props: field.object({
    quote: field.richtext({
      label: 'Quote',
      nodeClasses: {
        paragraph:
          'text-xl font-medium leading-8 text-gray-900 sm:text-2xl sm:leading-9',
      },
    }),
    authorName: field.string({ label: 'Author Name' }),
    authorRole: field.string({ label: 'Author Role' }),
    authorImage: field.string({ label: 'Author Image URL' }),
    companyLogo: field.string({ label: 'Company Logo URL' }),
  }),
})

export type TestimonialProps = PropsOf<typeof testimonialSchema>
