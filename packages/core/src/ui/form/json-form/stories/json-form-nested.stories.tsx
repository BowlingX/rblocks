import type { Meta, StoryObj } from '@storybook/react-vite'

import { fn } from 'storybook/test'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'

const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/Nested',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const complexNestedForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'complexNested',
    props: field.object({
      title: field.string({
        label: 'Page Title',
        description: 'The main title of the page',
      }),
      slug: field.string({
        label: 'URL Slug',
        description: 'URL-friendly identifier',
      }),
      published: field
        .boolean({
          label: 'Published',
          description: 'Make this page visible',
        })
        .optional(),
      seo: field
        .object(
          {
            metaTitle: field.string({ label: 'Meta Title' }).optional(),
            metaDescription: field
              .string({ label: 'Meta Description' })
              .optional(),
            openGraph: field
              .object(
                {
                  ogTitle: field.string({ label: 'OG Title' }).optional(),
                  ogDescription: field
                    .string({ label: 'OG Description' })
                    .optional(),
                  ogImage: field.string({ label: 'OG Image URL' }).optional(),
                },
                {
                  label: 'Open Graph',
                  description: 'Social media sharing settings',
                },
              )
              .optional(),
            twitter: field
              .object(
                {
                  cardType: field
                    .enum({
                      label: 'Card Type',
                      options: [
                        { value: 'summary', label: 'Summary' },
                        {
                          value: 'summary_large_image',
                          label: 'Large Image',
                        },
                        { value: 'app', label: 'App' },
                      ],
                    })
                    .optional(),
                  site: field.string({ label: 'Twitter Handle' }).optional(),
                },
                { label: 'Twitter Card' },
              )
              .optional(),
          },
          { label: 'SEO Settings' },
        )
        .optional(),
      sections: field
        .array(
          field.object({
            sectionTitle: field.string({ label: 'Section Title' }),
            sectionType: field.enum({
              label: 'Type',
              options: [
                { value: 'hero', label: 'Hero' },
                { value: 'features', label: 'Features' },
                { value: 'content', label: 'Content' },
                { value: 'cta', label: 'Call to Action' },
              ],
            }),
            visible: field.boolean({ label: 'Visible' }).optional(),
            styling: field
              .object(
                {
                  backgroundColor: field
                    .enum({
                      label: 'Background',
                      options: [
                        { value: 'white', label: 'White' },
                        { value: 'gray', label: 'Gray' },
                        { value: 'dark', label: 'Dark' },
                      ],
                    })
                    .optional(),
                  padding: field
                    .enum({
                      label: 'Padding',
                      options: [
                        { value: 'none', label: 'None' },
                        { value: 'small', label: 'Small' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'large', label: 'Large' },
                      ],
                    })
                    .optional(),
                },
                { label: 'Styling', description: 'Styling' },
              )
              .optional(),
            items: field
              .array(
                field.object({
                  itemTitle: field.string({ label: 'Title' }).optional(),
                  itemDescription: field
                    .string({ label: 'Description' })
                    .optional(),
                  link: field
                    .object(
                      {
                        url: field.string({ label: 'URL' }).optional(),
                        openInNewTab: field
                          .boolean({ label: 'Open in New Tab' })
                          .optional(),
                      },
                      { label: 'Link' },
                    )
                    .optional(),
                }),
                { label: 'Section Items' },
              )
              .optional(),
          }),
          {
            label: 'Page Sections',
            description: 'Content sections of the page',
          },
        )
        .optional(),
      layout: field
        .object(
          {
            maxWidth: field
              .enum({
                label: 'Max Width',
                options: [
                  { value: 'narrow', label: 'Narrow (720px)' },
                  { value: 'normal', label: 'Normal (1024px)' },
                  { value: 'wide', label: 'Wide (1280px)' },
                  { value: 'full', label: 'Full Width' },
                ],
              })
              .optional(),
            showHeader: field.boolean({ label: 'Show Header' }).optional(),
            showFooter: field.boolean({ label: 'Show Footer' }).optional(),
            spacing: field
              .object(
                {
                  horizontal: field
                    .number({ label: 'Horizontal (px)' })
                    .min(0)
                    .max(100)
                    .optional(),
                  vertical: field
                    .number({ label: 'Vertical (px)' })
                    .min(0)
                    .max(100)
                    .optional(),
                },
                { label: 'Spacing' },
              )
              .optional(),
          },
          { label: 'Layout Settings' },
        )
        .optional(),
      tags: field
        .array(field.string({ label: 'Tag' }), {
          label: 'Tags',
          description: 'Keywords for categorization',
        })
        .optional(),
    }),
  }),
)

/**
 * Complex deeply nested form with:
 * - Root-level primitives (title, slug, published)
 * - Nested objects (seo, layout) with their own nested objects (openGraph, twitter, spacing)
 * - Arrays of objects (sections) with nested objects (styling) and nested arrays (items)
 * - Simple string arrays (tags)
 */
export const ComplexNested: Story = {
  args: {
    schema: complexNestedForm.jsonSchema,
    uiSchema: complexNestedForm.uiSchema,
    validator: complexNestedForm.validator,
    formData: {
      title: 'Welcome to Our Platform',
      slug: 'welcome',
      published: true,
      seo: {
        metaTitle: 'Welcome | Our Platform',
        metaDescription: 'Get started with our platform',
        openGraph: {
          ogTitle: 'Welcome to Our Platform',
          ogDescription: 'The best solution for your needs',
          ogImage: 'https://example.com/og-image.jpg',
        },
        twitter: {
          cardType: 'summary_large_image',
          site: '@ourplatform',
        },
      },
      sections: [
        {
          sectionTitle: 'Hero Section',
          sectionType: 'hero',
          visible: true,
          styling: { backgroundColor: 'dark', padding: 'large' },
          items: [
            {
              itemTitle: 'Main Headline',
              itemDescription: 'Welcome to the future of productivity',
              link: { url: '/get-started', openInNewTab: false },
            },
          ],
        },
        {
          sectionTitle: 'Features',
          sectionType: 'features',
          visible: true,
          styling: { backgroundColor: 'white', padding: 'medium' },
          items: [
            {
              itemTitle: 'Fast',
              itemDescription: 'Lightning fast performance',
              link: { url: '/features/speed', openInNewTab: false },
            },
            {
              itemTitle: 'Secure',
              itemDescription: 'Enterprise-grade security',
              link: { url: '/features/security', openInNewTab: false },
            },
            {
              itemTitle: 'Scalable',
              itemDescription: 'Grows with your business',
              link: { url: '/features/scale', openInNewTab: false },
            },
          ],
        },
      ],
      layout: {
        maxWidth: 'normal',
        showHeader: true,
        showFooter: true,
        spacing: { horizontal: 24, vertical: 32 },
      },
      tags: ['welcome', 'getting-started', 'landing-page'],
    },
    onChange: fn(),
  },
}

const nestedArraysForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'nestedArrays',
    props: field.object({
      quizTitle: field.string({ label: 'Quiz Title' }).optional(),
      questions: field
        .array(
          field.object({
            questionText: field.string({ label: 'Question' }),
            questionType: field.enum({
              label: 'Type',
              options: [
                { value: 'single', label: 'Single Choice' },
                { value: 'multiple', label: 'Multiple Choice' },
                { value: 'text', label: 'Free Text' },
              ],
            }),
            required: field.boolean({ label: 'Required' }).optional(),
            answers: field
              .array(
                field.object({
                  text: field.string({ label: 'Answer Text' }),
                  isCorrect: field.boolean({ label: 'Correct' }).optional(),
                  points: field
                    .number({ label: 'Points' })
                    .min(0)
                    .max(100)
                    .optional(),
                }),
                { label: 'Answers' },
              )
              .optional(),
          }),
          { label: 'Questions' },
        )
        .optional(),
    }),
  }),
)

/**
 * Schema focused on nested arrays - arrays containing objects with their own arrays.
 */
export const NestedArrays: Story = {
  args: {
    schema: nestedArraysForm.jsonSchema,
    uiSchema: nestedArraysForm.uiSchema,
    validator: nestedArraysForm.validator,
    formData: {
      quizTitle: 'JavaScript Fundamentals',
      questions: [
        {
          questionText: 'What is the typeof null in JavaScript?',
          questionType: 'single',
          required: true,
          answers: [
            { text: 'null', isCorrect: false, points: 0 },
            { text: 'undefined', isCorrect: false, points: 0 },
            { text: 'object', isCorrect: true, points: 10 },
            { text: 'number', isCorrect: false, points: 0 },
          ],
        },
        {
          questionText: 'Which of these are falsy values?',
          questionType: 'multiple',
          required: true,
          answers: [
            { text: '0', isCorrect: true, points: 5 },
            { text: '""', isCorrect: true, points: 5 },
            { text: '[]', isCorrect: false, points: 0 },
            { text: 'null', isCorrect: true, points: 5 },
          ],
        },
      ],
    },
    onChange: fn(),
  },
}
