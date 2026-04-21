import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { MessageSquareQuote } from 'lucide-react'

export const testimonialGridSchema = defineComponent({
  type: 'testimonialGrid',
  displayLabel: 'Testimonial Grid',
  treeIcon: <MessageSquareQuote />,
  defaultValues: () => ({
    padding: 64,
    backgroundColor: '#0f2a3d' as const,
    testimonials: [
      {
        quote: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'My 16 year old senior Angelina Jolie was diagnosed with diabetes in April 2025. I noticed her not eating too much, practically living by the water fountain, using her litter box more than usual.',
                },
              ],
            },
          ],
        },
        readMoreUrl: 'https://example.com',
        authorName: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Claudia Russo' }],
            },
          ],
        },
        subtitle: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Angelina Jolie' }],
            },
          ],
        },
      },
      {
        quote: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Minetje has had kidney disease for a few years now, and I have always read a lot online about treatments and what other people in other parts of the world do.',
                },
              ],
            },
          ],
        },
        readMoreUrl: 'https://example.com',
        authorName: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Renske' }],
            },
          ],
        },
        subtitle: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Minetje' }],
            },
          ],
        },
      },
      {
        quote: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Our story started a little over a year ago. I remember being so scared of diabetes. I had no idea how to shoot, the true importance of low carb diets, testing before each injection.',
                },
              ],
            },
          ],
        },
        readMoreUrl: 'https://example.com',
        authorName: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Marissa Colaianni' }],
            },
          ],
        },
        subtitle: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'October' }],
            },
          ],
        },
      },
    ],
  }),
  props: field.object({
    padding: field.number({ label: 'Padding (px)' }).default(64),
    backgroundColor: field
      .color({
        label: 'Background Color',
        presets: [
          { value: '#0f2a3d', label: 'Dark Navy', swatch: '#0f2a3d' },
          { value: '#1a1a2e', label: 'Dark Blue', swatch: '#1a1a2e' },
          { value: '#2d3436', label: 'Dark Gray', swatch: '#2d3436' },
        ],
      })
      .default('#0f2a3d'),
    testimonials: field.array(
      field.object({
        quote: field.richtext({
          label: 'Quote',
          singleBlock: { tag: 'paragraph' },
          nodeClasses: {
            paragraph: 'text-sm leading-relaxed text-gray-700',
          },
        }),
        readMoreUrl: field
          .url({ label: 'Read More URL' })
          .default('https://example.com'),
        authorName: field.richtext({
          label: 'Author Name',
          singleBlock: { tag: 'paragraph' },
          nodeClasses: {
            paragraph: 'text-base font-bold text-gray-900',
          },
        }),
        subtitle: field.richtext({
          label: 'Subtitle',
          singleBlock: { tag: 'paragraph' },
          nodeClasses: {
            paragraph: 'text-sm text-gray-500',
          },
        }),
      }),
      { label: 'Testimonials' },
    ),
  }),
})

export type TestimonialGridProps = PropsOf<typeof testimonialGridSchema>
