import type { IChangeEvent } from '@rjsf/core'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useCallback, useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { componentSchemaToJsonSchema, defineComponent, field } from '#schema'
import { JsonForm } from './json-form'

/**
 * A JSON form renderer that generates forms from JSON Schema using RJSF and custom field components
 */
const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/General',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const simpleForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'simple',
    props: field.object({
      firstName: field.string({
        label: 'First Name',
        description: 'Enter your first name',
      }),
      lastName: field.string({
        label: 'Last Name',
        description: 'Enter your last name',
      }),
      more: field.object(
        {
          bla: field.string({ label: 'Bla' }),
          blub: field
            .object(
              {
                foo: field.string({ label: 'Foo' }),
                blub: field
                  .object({
                    foo: field.string({ label: 'Foo' }).optional(),
                  })
                  .optional(),
              },
              { description: 'This is an object with a nested object' },
            )
            .optional(),
        },
        { label: 'This is an object' },
      ),
    }),
  }),
)

/**
 * Basic JSON form with two text fields
 */
export const Simple: Story = {
  args: {
    schema: simpleForm.jsonSchema,
    uiSchema: simpleForm.uiSchema,
    formData: { firstName: '', lastName: '' },
    onChange: fn(),
    onError: fn(),
  },
}

const validationForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'validation',
    props: field.object({
      email: field.email({
        label: 'Email Address',
        description: 'Your email address for notifications',
      }),
      username: field.string({
        label: 'Username',
        description: 'Choose a unique username',
      }),
      someField: field.enum({
        label: 'Some Field',
        placeholder: 'Please choose...',
        options: [
          { value: 'arg', label: 'Foo' },
          { value: 'bla', label: 'Bar' },
        ],
      }),
    }),
  }),
)

/**
 * Form with validation and formatting requirements
 */
export const WithValidation: Story = {
  args: {
    schema: validationForm.jsonSchema,
    uiSchema: validationForm.uiSchema,
    formData: { email: '', username: '' },
    onChange: fn(),
    onError: fn(),
  },
}

/**
 * Form with pre-filled data
 */
export const WithInitialData: Story = {
  args: {
    schema: simpleForm.jsonSchema,
    uiSchema: simpleForm.uiSchema,
    formData: { firstName: 'John', lastName: 'Doe' },
    onChange: fn(),
  },
}

/**
 * Form with submit functionality
 */
export const WithSubmit: Story = {
  args: {
    schema: simpleForm.jsonSchema,
    uiSchema: simpleForm.uiSchema,
    formData: { firstName: '', lastName: '' },
    onChange: fn(),
    onSubmit: fn(),
  },
}

const radioEnumForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'radioEnum',
    props: field.object({
      viewMode: field.enum({
        label: 'View Mode',
        description: 'Choose how to display items',
        widget: 'radio',
        options: [
          { value: 'list', label: 'List View' },
          { value: 'grid', label: 'Grid View' },
          { value: 'board', label: 'Board View' },
        ],
      }),
      sortOrder: field.enum({
        label: 'Sort Order',
        widget: 'radio',
        options: [
          { value: 'asc', label: 'Ascending' },
          { value: 'desc', label: 'Descending' },
        ],
      }),
      timeRange: field.enum({
        label: 'Time Range',
        widget: 'radio',
        options: [
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'year', label: 'Year' },
        ],
      }),
    }),
  }),
)

/**
 * Form with radio segment buttons for enum fields
 */
export const WithRadioEnums: Story = {
  args: {
    schema: radioEnumForm.jsonSchema,
    uiSchema: radioEnumForm.uiSchema,
    formData: { viewMode: 'list', sortOrder: 'asc', timeRange: 'week' },
    onChange: fn(),
  },
}

const nullableRadioEnumForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'nullableRadioEnum',
    props: field.object({
      viewMode: field
        .enum({
          label: 'View Mode (nullable, starts null)',
          widget: 'radio',
          options: [
            { value: 'list', label: 'List View' },
            { value: 'grid', label: 'Grid View' },
            { value: 'board', label: 'Board View' },
          ],
        })
        .nullable(),
      sortOrder: field
        .enum({
          label: 'Sort Order (nullable, starts with value)',
          widget: 'radio',
          options: [
            { value: 'asc', label: 'Ascending' },
            { value: 'desc', label: 'Descending' },
          ],
        })
        .nullable(),
      timeRange: field.enum({
        label: 'Time Range (required)',
        widget: 'radio',
        options: [
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'year', label: 'Year' },
        ],
      }),
    }),
  }),
)

/**
 * Form with nullable radio enum fields that start with null/undefined values
 */
export const WithNullableRadioEnums: Story = {
  args: {
    schema: nullableRadioEnumForm.jsonSchema,
    uiSchema: nullableRadioEnumForm.uiSchema,
    formData: { viewMode: null, sortOrder: 'asc', timeRange: 'week' },
    onChange: fn(),
  },
}

const uiSchemaRadioForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'uiSchemaRadio',
    props: field.object({
      theme: field.enum({
        label: 'Theme',
        description: 'Choose your preferred theme',
        widget: 'radio',
        options: [
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
          { value: 'system', label: 'System' },
        ],
      }),
      density: field.enum({
        label: 'Density',
        description: 'UI density setting',
        widget: 'radio',
        options: [
          { value: 'compact', label: 'Compact' },
          { value: 'comfortable', label: 'Comfortable' },
          { value: 'spacious', label: 'Spacious' },
        ],
      }),
      language: field.enum({
        label: 'Language',
        description: 'Select your language',
        options: [
          { value: 'en', label: 'English' },
          { value: 'de', label: 'German' },
          { value: 'fr', label: 'French' },
          { value: 'es', label: 'Spanish' },
        ],
      }),
    }),
  }),
)

/**
 * Form using CMS field metadata to select the radio widget.
 * Theme and Density use RadioSegmentButtons, Language uses the default Select.
 */
export const WithUiSchemaRadio: Story = {
  args: {
    schema: uiSchemaRadioForm.jsonSchema,
    uiSchema: uiSchemaRadioForm.uiSchema,
    formData: { theme: 'system', density: 'comfortable', language: 'en' },
    onChange: fn(),
  },
}

const booleanForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'boolean',
    props: field.object({
      emailNotifications: field.boolean({
        label: 'Email Notifications',
        description: 'Receive updates via email',
      }),
      pushNotifications: field.boolean({
        label: 'Push Notifications',
        description: 'Receive push notifications on your device',
      }),
      smsNotifications: field.boolean({
        label: 'SMS Notifications',
        description: 'Receive text message alerts',
      }),
      marketingEmails: field.boolean({
        label: 'Marketing Emails',
        description: 'Receive promotional content and offers',
      }),
    }),
  }),
)

/**
 * Form with switch toggles for boolean fields
 */
export const WithBooleans: Story = {
  args: {
    schema: booleanForm.jsonSchema,
    uiSchema: booleanForm.uiSchema,
    formData: {
      emailNotifications: true,
      pushNotifications: true,
      smsNotifications: false,
      marketingEmails: false,
    },
    onChange: fn(),
  },
}

const numberForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'number',
    props: field.object({
      quantity: field
        .number({
          label: 'Quantity',
          description: 'Number of items',
        })
        .min(1)
        .max(100),
      price: field
        .number({
          label: 'Price',
          description: 'Price per unit',
        })
        .multipleOf(0.01)
        .min(0),
      discount: field
        .number({
          label: 'Discount (%)',
          description: 'Discount percentage',
        })
        .max(100),
      rating: field
        .number({
          label: 'Rating',
          description: 'Product rating (0-5)',
        })
        .multipleOf(0.5)
        .min(0)
        .max(5),
    }),
  }),
)

/**
 * Form with number fields for numeric inputs
 */
export const WithNumbers: Story = {
  args: {
    schema: numberForm.jsonSchema,
    uiSchema: numberForm.uiSchema,
    formData: { quantity: 1, price: 29.99, discount: 0, rating: 4.5 },
    onChange: fn(),
  },
}

const combinedForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'combined',
    props: field.object({
      productName: field.string({ label: 'Product Name' }),
      category: field.enum({
        label: 'Category',
        options: [
          { value: 'electronics', label: 'Electronics' },
          { value: 'clothing', label: 'Clothing' },
          { value: 'books', label: 'Books' },
          { value: 'home', label: 'Home & Garden' },
        ],
      }),
      quantity: field
        .number({
          label: 'Quantity',
        })
        .min(1)
        .max(99),
      price: field
        .number({
          label: 'Unit Price',
        })
        .multipleOf(0.01)
        .min(0),
      priority: field.enum({
        label: 'Shipping Priority',
        options: [
          { value: 'standard', label: 'Standard' },
          { value: 'express', label: 'Express' },
          { value: 'overnight', label: 'Overnight' },
        ],
      }),
      giftWrap: field.boolean({
        label: 'Gift Wrap',
        description: 'Wrap item as a gift',
      }),
      includeReceipt: field.boolean({
        label: 'Include Receipt',
        description: 'Include a printed receipt in the package',
      }),
    }),
  }),
)

/**
 * Combined form showcasing all widget types (radio, switch, number)
 */
export const CombinedWidgets: Story = {
  args: {
    schema: combinedForm.jsonSchema,
    uiSchema: combinedForm.uiSchema,
    formData: {
      productName: '',
      category: 'electronics',
      quantity: 1,
      price: 0,
      priority: 'standard',
      giftWrap: false,
      includeReceipt: true,
    },
    onChange: fn(),
  },
}

const arrayForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'array',
    props: field.object({
      tasks: field.array(
        field.object({
          title: field.string({ label: 'Task Title' }),
          priority: field
            .enum({
              label: 'Priority',
              options: [
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
              ],
            })
            .optional(),
          completed: field.boolean({ label: 'Completed' }).optional(),
        }),
        { label: 'Tasks', description: 'Drag items to reorder them' },
      ),
    }),
  }),
)

/**
 * Form with array field supporting drag-and-drop reordering
 */
export const WithArray: Story = {
  args: {
    schema: arrayForm.jsonSchema,
    uiSchema: arrayForm.uiSchema,
    formData: {
      tasks: [
        { title: 'First task', priority: 'high', completed: false },
        { title: 'Second task', priority: 'medium', completed: true },
        { title: 'Third task', priority: 'low', completed: false },
      ],
    },
    onChange: fn(),
  },
}

const simpleArrayForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'simpleArray',
    props: field.object({
      tags: field.array(field.string({ label: 'Tag' }), {
        label: 'Tags',
        description: 'Add tags to categorize the item',
      }),
    }),
  }),
)

/**
 * Form with simple string array
 */
export const WithSimpleArray: Story = {
  args: {
    schema: simpleArrayForm.jsonSchema,
    uiSchema: simpleArrayForm.uiSchema,
    formData: { tags: ['react', 'typescript', 'design-system'] },
    onChange: fn(),
  },
}

const emptyArrayForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'emptyArray',
    props: field.object({
      bookmarks: field.array(
        field.object({
          name: field.string({ label: 'Name' }),
          url: field.string({ label: 'URL' }),
        }),
        {
          label: 'Bookmarks',
          description: 'Your saved bookmarks will appear here',
        },
      ),
    }),
  }),
)

/**
 * Form with empty array showing empty state
 */
export const WithEmptyArray: Story = {
  args: {
    schema: emptyArrayForm.jsonSchema,
    uiSchema: emptyArrayForm.uiSchema,
    formData: { bookmarks: [] },
    onChange: fn(),
  },
}

const complexNestedForm = componentSchemaToJsonSchema(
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

const nestedArraysForm = componentSchemaToJsonSchema(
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

const mixedNestedForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'mixedNested',
    props: field.object({
      content: field.string(),
      tag: field.enum({
        options: ['p', 'h1', 'h2', 'h3', 'span'],
      }),
      foo: field.array(field.string(), { label: 'Foo Array' }),
      blub: field.object({
        bar: field.string(),
        baz: field.number(),
        xyz: field.array(
          field.object({
            bla: field.boolean().optional(),
            qux: field.array(field.string(), { label: 'Qux Array' }),
          }),
          { label: 'XYZ Array' },
        ),
      }),
    }),
  }),
)

/**
 * Test case for mixed primitives, arrays, and nested objects.
 */
export const MixedNested: Story = {
  args: {
    schema: mixedNestedForm.jsonSchema,
    uiSchema: mixedNestedForm.uiSchema,
    formData: {
      content: 'Hello World',
      tag: 'h1',
      foo: ['item1', 'item2'],
      blub: {
        bar: 'bar value',
        baz: 42,
        xyz: [{ qux: ['qux1', 'qux2'] }],
      },
    },
    onChange: fn(),
  },
}

const multiSelectForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'multiSelect',
    props: field.object({
      frameworks: field
        .array(
          field.enum({
            options: [
              { value: 'react', label: 'React' },
              { value: 'vue', label: 'Vue' },
              { value: 'svelte', label: 'Svelte' },
              { value: 'angular', label: 'Angular' },
              { value: 'solid', label: 'Solid' },
            ],
          }),
          {
            label: 'Frameworks',
            uniqueItems: true,
            placeholder: 'Select frameworks…',
          },
        )
        .min(1)
        .max(3),
      colors: field.array(
        field.enum({
          options: [
            { value: 'red', label: 'Red' },
            { value: 'green', label: 'Green' },
            { value: 'blue', label: 'Blue' },
            { value: 'yellow', label: 'Yellow' },
          ],
        }),
        {
          label: 'Favorite Colors',
          uniqueItems: true,
          placeholder: 'Pick colors…',
        },
      ),
    }),
  }),
)

/**
 * Form with multi-select dropdown for choosing multiple enum values.
 * Validates that the label renders and selections are reflected in the trigger.
 */
export const WithMultiSelect: Story = {
  args: {
    schema: multiSelectForm.jsonSchema,
    uiSchema: multiSelectForm.uiSchema,
    formData: { frameworks: ['react', 'svelte'], colors: [] },
    onChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('Frameworks')).toBeInTheDocument()
    })

    const frameworksLabel = canvas.getByText('Frameworks')
    const frameworksField = frameworksLabel.closest('div')
    expect(frameworksField).toBeInTheDocument()
    const trigger = within(frameworksField as HTMLElement).getByRole('combobox')
    expect(trigger).toHaveTextContent('React')
    expect(trigger).toHaveTextContent('Svelte')

    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(trigger)

    const angularOption = await body.findByRole('option', { name: 'Angular' })
    await userEvent.click(angularOption)

    await waitFor(() => {
      expect(trigger).toHaveTextContent('Angular')
    })
  },
}

const comboboxEnumForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'comboboxEnum',
    props: field.object({
      country: field.enum({
        label: 'Country',
        description: 'Select your country',
        widget: 'combobox',
        placeholder: 'Search countries…',
        options: [
          { value: 'us', label: 'United States' },
          { value: 'gb', label: 'United Kingdom' },
          { value: 'de', label: 'Germany' },
          { value: 'fr', label: 'France' },
          { value: 'es', label: 'Spain' },
          { value: 'it', label: 'Italy' },
          { value: 'jp', label: 'Japan' },
          { value: 'kr', label: 'South Korea' },
          { value: 'br', label: 'Brazil' },
          { value: 'au', label: 'Australia' },
        ],
      }),
      language: field
        .enum({
          label: 'Language',
          widget: 'combobox',
          placeholder: 'Search languages…',
          options: [
            { value: 'en', label: 'English' },
            { value: 'de', label: 'German' },
            { value: 'fr', label: 'French' },
            { value: 'es', label: 'Spanish' },
            { value: 'it', label: 'Italian' },
            { value: 'ja', label: 'Japanese' },
          ],
        })
        .optional(),
    }),
  }),
)

/**
 * Form with combobox widgets for searchable enum dropdowns
 */
export const WithCombobox: Story = {
  args: {
    schema: comboboxEnumForm.jsonSchema,
    uiSchema: comboboxEnumForm.uiSchema,
    formData: { country: 'de' },
    onChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('Country')).toBeInTheDocument()
    })

    const inputs = canvas.getAllByRole('combobox')
    const countryInput = inputs[0]

    await waitFor(() => {
      expect(countryInput).toHaveValue('Germany')
    })

    await userEvent.clear(countryInput)
    await userEvent.type(countryInput, 'jap')

    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => {
      expect(body.getByRole('option', { name: 'Japan' })).toBeInTheDocument()
    })

    await userEvent.click(body.getByRole('option', { name: 'Japan' }))

    await waitFor(() => {
      expect(countryInput).toHaveValue('Japan')
    })
  },
}

const comboboxMultiSelectForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'comboboxMultiSelect',
    props: field.object({
      skills: field
        .array(
          field.enum({
            widget: 'combobox',
            options: [
              { value: 'react', label: 'React' },
              { value: 'vue', label: 'Vue' },
              { value: 'svelte', label: 'Svelte' },
              { value: 'angular', label: 'Angular' },
              { value: 'solid', label: 'Solid' },
              { value: 'typescript', label: 'TypeScript' },
              { value: 'graphql', label: 'GraphQL' },
              { value: 'rust', label: 'Rust' },
            ],
          }),
          {
            label: 'Skills',
            uniqueItems: true,
            placeholder: 'Search skills…',
          },
        )
        .min(1)
        .max(5),
    }),
  }),
)

/**
 * Combobox multi-select with searchable chip selection
 */
export const WithComboboxMultiSelect: Story = {
  args: {
    schema: comboboxMultiSelectForm.jsonSchema,
    uiSchema: comboboxMultiSelectForm.uiSchema,
    formData: { skills: ['react', 'typescript'] },
    onChange: fn(),
  },
}

const controlledForm = componentSchemaToJsonSchema(
  defineComponent({
    type: 'controlled',
    props: field.object({
      title: field.string({ label: 'Title' }),
      count: field.number({ label: 'Count' }),
    }),
  }),
)

function ControlledJsonForm() {
  const [formData, setFormData] = useState({ title: 'Hello', count: 0 })

  const handleChange = useCallback((data: IChangeEvent) => {
    setFormData(data.formData)
  }, [])

  return (
    <JsonForm
      schema={controlledForm.jsonSchema}
      uiSchema={controlledForm.uiSchema}
      formData={formData}
      onChange={handleChange}
    />
  )
}

export const Controlled: Story = {
  render: () => <ControlledJsonForm />,
}
