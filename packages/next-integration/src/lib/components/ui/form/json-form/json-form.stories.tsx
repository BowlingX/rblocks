import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { JsonForm } from './json-form';

/**
 * A JSON form renderer that generates forms from JSON Schema using RJSF and custom field components
 */
const meta: Meta<typeof JsonForm> = {
  title: 'Forms/JSONForm/General',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
};

export default meta;

type Story = StoryObj<typeof JsonForm>;

// Example schema with 2 simple text fields
const simpleSchema: RJSFSchema = {
  type: 'object',
  properties: {
    firstName: {
      type: 'string',
      title: 'First Name',
      description: 'Enter your first name',
    },
    lastName: {
      type: 'string',
      title: 'Last Name',
      description: 'Enter your last name',
    },
    more: {
      type: 'object',
      title: 'This is an object',
      properties: {
        bla: {
          type: 'string',
          title: 'Bla',
        },
        blub: {
          type: 'object',
          description: 'This is an object with a nested object',
          properties: {
            foo: {
              type: 'string',
              title: 'Foo',
            },
            blub: {
              type: 'object',
              properties: {
                foo: {
                  type: 'string',
                  title: 'Foo',
                },
              },
            },
          },
          required: ['foo'],
        },
      },
      required: ['bla'],
    },
  },
  required: ['firstName', 'lastName', 'more'],
};

const simpleInitialData = {
  firstName: '',
  lastName: '',
};

/**
 * Basic JSON form with two text fields
 */
export const Simple: Story = {
  args: {
    schema: simpleSchema,
    formData: simpleInitialData,
    onChange: (data) => console.log('Form data changed:', data),
    onError: (errors) => console.log('Form errors:', errors),
  },
};

// More complex schema for demonstration
const userProfileSchema: RJSFSchema = {
  type: 'object',
  title: 'User Profile',
  properties: {
    email: {
      type: 'string',
      title: 'Email Address',
      description: 'Your email address for notifications',
      format: 'email',
    },
    username: {
      type: 'string',
      title: 'Username',
      description: 'Choose a unique username',
      minLength: 3,
      maxLength: 20,
    },
    someField: {
      type: ['string', 'null'],
      title: 'Some Field',
      oneOf: [
        {
          const: null,
          title: 'Please choose...',
        },
        {
          const: 'arg',
          title: 'Foo',
        },
        {
          const: 'bla',
          title: 'Bar',
        },
      ],
    },
  },
  required: ['email', 'username', 'someField'],
};

/**
 * Form with validation and formatting requirements
 */
export const WithValidation: Story = {
  args: {
    schema: userProfileSchema,
    formData: {
      email: '',
      username: '',
    },
    onChange: (data) => console.log('User profile data:', data),
    onError: (errors) => console.log('Validation errors:', errors),
  },
};

/**
 * Form with pre-filled data
 */
export const WithInitialData: Story = {
  args: {
    schema: simpleSchema,
    formData: {
      firstName: 'John',
      lastName: 'Doe',
    },
    onChange: (data) => console.log('Updated data:', data),
  },
};

/**
 * Form with submit functionality
 */
export const WithSubmit: Story = {
  args: {
    schema: simpleSchema,
    formData: {
      firstName: '',
      lastName: '',
    },
    onChange: (data) => console.log('Form data changed:', data),
    onSubmit: (data) => {
      console.log('Form submitted:', data);
      alert(`Form submitted with: ${JSON.stringify(data, null, 2)}`);
    },
  },
};

// Schema demonstrating radio widget with enum
const radioEnumSchema: RJSFSchema = {
  type: 'object',
  title: 'View Settings',
  properties: {
    viewMode: {
      type: 'string',
      title: 'View Mode',
      description: 'Choose how to display items',
      oneOf: [
        { const: 'list', title: 'List View' },
        { const: 'grid', title: 'Grid View' },
        { const: 'board', title: 'Board View' },
      ],
    },
    sortOrder: {
      type: 'string',
      title: 'Sort Order',
      oneOf: [
        { const: 'asc', title: 'Ascending' },
        { const: 'desc', title: 'Descending' },
      ],
    },
    timeRange: {
      type: 'string',
      title: 'Time Range',
      oneOf: [
        { const: 'day', title: 'Day' },
        { const: 'week', title: 'Week' },
        { const: 'month', title: 'Month' },
        { const: 'year', title: 'Year' },
      ],
    },
  },
};

/**
 * Form with radio segment buttons for enum fields
 */
export const WithRadioEnums: Story = {
  args: {
    schema: radioEnumSchema,
    formData: {
      viewMode: 'list',
      sortOrder: 'asc',
      timeRange: 'week',
    },
    onChange: (data) => console.log('Settings changed:', data),
  },
};

// Schema with enum that defaults to select widget
const selectableFieldSchema: RJSFSchema = {
  type: 'object',
  title: 'Display Settings',
  properties: {
    theme: {
      type: 'string',
      title: 'Theme',
      description: 'Choose your preferred theme',
      oneOf: [
        { const: 'light', title: 'Light' },
        { const: 'dark', title: 'Dark' },
        { const: 'system', title: 'System' },
      ],
    },
    density: {
      type: 'string',
      title: 'Density',
      description: 'UI density setting',
      oneOf: [
        { const: 'compact', title: 'Compact' },
        { const: 'comfortable', title: 'Comfortable' },
        { const: 'spacious', title: 'Spacious' },
      ],
    },
    language: {
      type: 'string',
      title: 'Language',
      description: 'Select your language',
      oneOf: [
        { const: 'en', title: 'English' },
        { const: 'de', title: 'German' },
        { const: 'fr', title: 'French' },
        { const: 'es', title: 'Spanish' },
      ],
    },
  },
};

// UI Schema to override widget type to radio
const radioUiSchema: UiSchema = {
  theme: {
    'ui:widget': 'RadioWidget',
  },
  density: {
    'ui:widget': 'RadioWidget',
  },
  // language uses default SelectWidget (more than 3 options)
};

/**
 * Form using UI Schema to explicitly select the radio widget.
 * The `ui:widget: "RadioWidget"` property controls which widget renders the field.
 * Theme and Density use RadioSegmentButtons, Language uses the default Select.
 */
export const WithUiSchemaRadio: Story = {
  args: {
    schema: selectableFieldSchema,
    uiSchema: radioUiSchema,
    formData: {
      theme: 'system',
      density: 'comfortable',
      language: 'en',
    },
    onChange: (data) => console.log('Display settings:', data),
  },
};

// Schema demonstrating boolean switch widget
const booleanSchema: RJSFSchema = {
  type: 'object',
  title: 'Notification Settings',
  properties: {
    emailNotifications: {
      type: 'boolean',
      title: 'Email Notifications',
      description: 'Receive updates via email',
    },
    pushNotifications: {
      type: 'boolean',
      title: 'Push Notifications',
      description: 'Receive push notifications on your device',
    },
    smsNotifications: {
      type: 'boolean',
      title: 'SMS Notifications',
      description: 'Receive text message alerts',
    },
    marketingEmails: {
      type: 'boolean',
      title: 'Marketing Emails',
      description: 'Receive promotional content and offers',
    },
  },
};

/**
 * Form with switch toggles for boolean fields
 */
export const WithBooleans: Story = {
  args: {
    schema: booleanSchema,
    formData: {
      emailNotifications: true,
      pushNotifications: true,
      smsNotifications: false,
      marketingEmails: false,
    },
    onChange: (data) => console.log('Notification settings:', data),
  },
};

// Schema demonstrating number field widget
const numberSchema: RJSFSchema = {
  type: 'object',
  title: 'Product Configuration',
  properties: {
    quantity: {
      type: 'integer',
      title: 'Quantity',
      description: 'Number of items',
      minimum: 1,
      maximum: 100,
    },
    price: {
      type: 'number',
      title: 'Price',
      description: 'Price per unit',
      minimum: 0,
      multipleOf: 0.01,
    },
    discount: {
      type: 'integer',
      title: 'Discount (%)',
      description: 'Discount percentage',
      minimum: 0,
      maximum: 100,
    },
    rating: {
      type: 'number',
      title: 'Rating',
      description: 'Product rating (0-5)',
      minimum: 0,
      maximum: 5,
      multipleOf: 0.5,
    },
  },
};

/**
 * Form with number fields for numeric inputs
 */
export const WithNumbers: Story = {
  args: {
    schema: numberSchema,
    formData: {
      quantity: 1,
      price: 29.99,
      discount: 0,
      rating: 4.5,
    },
    onChange: (data) => console.log('Product config:', data),
  },
};

// Combined schema showcasing all widget types
const combinedSchema: RJSFSchema = {
  type: 'object',
  title: 'Order Form',
  properties: {
    productName: {
      type: 'string',
      title: 'Product Name',
    },
    category: {
      type: 'string',
      title: 'Category',
      oneOf: [
        { const: 'electronics', title: 'Electronics' },
        { const: 'clothing', title: 'Clothing' },
        { const: 'books', title: 'Books' },
        { const: 'home', title: 'Home & Garden' },
      ],
    },
    quantity: {
      type: 'integer',
      title: 'Quantity',
      minimum: 1,
      maximum: 99,
    },
    price: {
      type: 'number',
      title: 'Unit Price',
      minimum: 0,
      multipleOf: 0.01,
    },
    priority: {
      type: 'string',
      title: 'Shipping Priority',
      oneOf: [
        { const: 'standard', title: 'Standard' },
        { const: 'express', title: 'Express' },
        { const: 'overnight', title: 'Overnight' },
      ],
    },
    giftWrap: {
      type: 'boolean',
      title: 'Gift Wrap',
      description: 'Wrap item as a gift',
    },
    includeReceipt: {
      type: 'boolean',
      title: 'Include Receipt',
      description: 'Include a printed receipt in the package',
    },
  },
  required: ['productName', 'quantity', 'price'],
};

/**
 * Combined form showcasing all widget types (radio, switch, number)
 */
export const CombinedWidgets: Story = {
  args: {
    schema: combinedSchema,
    formData: {
      productName: '',
      category: 'electronics',
      quantity: 1,
      price: 0,
      priority: 'standard',
      giftWrap: false,
      includeReceipt: true,
    },
    onChange: (data) => console.log('Order data:', data),
  },
};

// Schema demonstrating array field with drag-and-drop reordering
const arraySchema: RJSFSchema = {
  type: 'object',
  title: 'Task List',
  properties: {
    tasks: {
      type: 'array',
      title: 'Tasks',
      description: 'Drag items to reorder them',
      items: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            title: 'Task Title',
          },
          priority: {
            type: 'string',
            title: 'Priority',
            oneOf: [
              { const: 'low', title: 'Low' },
              { const: 'medium', title: 'Medium' },
              { const: 'high', title: 'High' },
            ],
          },
          completed: {
            type: 'boolean',
            title: 'Completed',
          },
        },
        required: ['title'],
      },
    },
  },
};

/**
 * Form with array field supporting drag-and-drop reordering
 */
export const WithArray: Story = {
  args: {
    schema: arraySchema,
    formData: {
      tasks: [
        { title: 'First task', priority: 'high', completed: false },
        { title: 'Second task', priority: 'medium', completed: true },
        { title: 'Third task', priority: 'low', completed: false },
      ],
    },
    onChange: (data) => console.log('Tasks changed:', data),
  },
};

// Schema demonstrating simple string array
const simpleArraySchema: RJSFSchema = {
  type: 'object',
  title: 'Tags',
  properties: {
    tags: {
      type: 'array',
      title: 'Tags',
      description: 'Add tags to categorize the item',
      items: {
        type: 'string',
        title: 'Tag',
      },
    },
  },
};

/**
 * Form with simple string array
 */
export const WithSimpleArray: Story = {
  args: {
    schema: simpleArraySchema,
    formData: {
      tags: ['react', 'typescript', 'design-system'],
    },
    onChange: (data) => console.log('Tags changed:', data),
  },
};

// Schema demonstrating empty array
const emptyArraySchema: RJSFSchema = {
  type: 'object',
  title: 'Bookmarks',
  properties: {
    bookmarks: {
      type: 'array',
      title: 'Bookmarks',
      description: 'Your saved bookmarks will appear here',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            title: 'Name',
          },
          url: {
            type: 'string',
            title: 'URL',
            format: 'uri',
          },
        },
        required: ['name', 'url'],
      },
    },
  },
};

/**
 * Form with empty array showing empty state
 */
export const WithEmptyArray: Story = {
  args: {
    schema: emptyArraySchema,
    formData: {
      bookmarks: [],
    },
    onChange: (data) => console.log('Bookmarks changed:', data),
  },
};

// Complex deeply nested schema with multiple layers
const complexNestedSchema: RJSFSchema = {
  type: 'object',
  title: 'Page Configuration',
  properties: {
    // Root-level primitives
    title: {
      type: 'string',
      title: 'Page Title',
      description: 'The main title of the page',
    },
    slug: {
      type: 'string',
      title: 'URL Slug',
      description: 'URL-friendly identifier',
    },
    published: {
      type: 'boolean',
      title: 'Published',
      description: 'Make this page visible',
    },
    // Nested object with primitives and nested objects
    seo: {
      type: 'object',
      title: 'SEO Settings',
      properties: {
        metaTitle: {
          type: 'string',
          title: 'Meta Title',
        },
        metaDescription: {
          type: 'string',
          title: 'Meta Description',
        },
        // Deeply nested object (depth 2)
        openGraph: {
          type: 'object',
          title: 'Open Graph',
          description: 'Social media sharing settings',
          properties: {
            ogTitle: {
              type: 'string',
              title: 'OG Title',
            },
            ogDescription: {
              type: 'string',
              title: 'OG Description',
            },
            ogImage: {
              type: 'string',
              title: 'OG Image URL',
            },
          },
        },
        // Another depth 2 object
        twitter: {
          type: 'object',
          title: 'Twitter Card',
          properties: {
            cardType: {
              type: 'string',
              title: 'Card Type',
              oneOf: [
                { const: 'summary', title: 'Summary' },
                { const: 'summary_large_image', title: 'Large Image' },
                { const: 'app', title: 'App' },
              ],
            },
            site: {
              type: 'string',
              title: 'Twitter Handle',
            },
          },
        },
      },
    },
    // Array of objects with nested objects
    sections: {
      type: 'array',
      title: 'Page Sections',
      description: 'Content sections of the page',
      items: {
        type: 'object',
        description: 'Section settings',
        properties: {
          sectionTitle: {
            type: 'string',
            title: 'Section Title',
          },
          sectionType: {
            type: 'string',
            title: 'Type',
            oneOf: [
              { const: 'hero', title: 'Hero' },
              { const: 'features', title: 'Features' },
              { const: 'content', title: 'Content' },
              { const: 'cta', title: 'Call to Action' },
            ],
          },
          visible: {
            type: 'boolean',
            title: 'Visible',
          },
          // Nested object inside array item
          styling: {
            type: 'object',
            title: 'Styling',
            description: 'Styling',
            properties: {
              backgroundColor: {
                type: 'string',
                title: 'Background',
                oneOf: [
                  { const: 'white', title: 'White' },
                  { const: 'gray', title: 'Gray' },
                  { const: 'dark', title: 'Dark' },
                ],
              },
              padding: {
                type: 'string',
                title: 'Padding',
                oneOf: [
                  { const: 'none', title: 'None' },
                  { const: 'small', title: 'Small' },
                  { const: 'medium', title: 'Medium' },
                  { const: 'large', title: 'Large' },
                ],
              },
            },
          },
          // Array inside array item (nested array)
          items: {
            type: 'array',
            title: 'Section Items',
            items: {
              type: 'object',
              properties: {
                itemTitle: {
                  type: 'string',
                  title: 'Title',
                },
                itemDescription: {
                  type: 'string',
                  title: 'Description',
                },
                // Another nested object
                link: {
                  type: 'object',
                  title: 'Link',
                  properties: {
                    url: {
                      type: 'string',
                      title: 'URL',
                    },
                    openInNewTab: {
                      type: 'boolean',
                      title: 'Open in New Tab',
                    },
                  },
                },
              },
            },
          },
        },
        required: ['sectionTitle', 'sectionType'],
      },
    },
    // Another object at root level
    layout: {
      type: 'object',
      title: 'Layout Settings',
      properties: {
        maxWidth: {
          type: 'string',
          title: 'Max Width',
          oneOf: [
            { const: 'narrow', title: 'Narrow (720px)' },
            { const: 'normal', title: 'Normal (1024px)' },
            { const: 'wide', title: 'Wide (1280px)' },
            { const: 'full', title: 'Full Width' },
          ],
        },
        showHeader: {
          type: 'boolean',
          title: 'Show Header',
        },
        showFooter: {
          type: 'boolean',
          title: 'Show Footer',
        },
        // Nested object
        spacing: {
          type: 'object',
          title: 'Spacing',
          properties: {
            horizontal: {
              type: 'integer',
              title: 'Horizontal (px)',
              minimum: 0,
              maximum: 100,
            },
            vertical: {
              type: 'integer',
              title: 'Vertical (px)',
              minimum: 0,
              maximum: 100,
            },
          },
        },
      },
    },
    // Simple array of strings at root
    tags: {
      type: 'array',
      title: 'Tags',
      description: 'Keywords for categorization',
      items: {
        type: 'string',
        title: 'Tag',
      },
    },
  },
  required: ['title', 'slug'],
};

const complexNestedData = {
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
      styling: {
        backgroundColor: 'dark',
        padding: 'large',
      },
      items: [
        {
          itemTitle: 'Main Headline',
          itemDescription: 'Welcome to the future of productivity',
          link: {
            url: '/get-started',
            openInNewTab: false,
          },
        },
      ],
    },
    {
      sectionTitle: 'Features',
      sectionType: 'features',
      visible: true,
      styling: {
        backgroundColor: 'white',
        padding: 'medium',
      },
      items: [
        {
          itemTitle: 'Fast',
          itemDescription: 'Lightning fast performance',
          link: {
            url: '/features/speed',
            openInNewTab: false,
          },
        },
        {
          itemTitle: 'Secure',
          itemDescription: 'Enterprise-grade security',
          link: {
            url: '/features/security',
            openInNewTab: false,
          },
        },
        {
          itemTitle: 'Scalable',
          itemDescription: 'Grows with your business',
          link: {
            url: '/features/scale',
            openInNewTab: false,
          },
        },
      ],
    },
  ],
  layout: {
    maxWidth: 'normal',
    showHeader: true,
    showFooter: true,
    spacing: {
      horizontal: 24,
      vertical: 32,
    },
  },
  tags: ['welcome', 'getting-started', 'landing-page'],
};

/**
 * Complex deeply nested form with:
 * - Root-level primitives (title, slug, published)
 * - Nested objects (seo, layout) with their own nested objects (openGraph, twitter, spacing)
 * - Arrays of objects (sections) with nested objects (styling) and nested arrays (items)
 * - Simple string arrays (tags)
 *
 * This story is useful for testing the visual hierarchy and usability
 * of forms with multiple layers of nesting.
 */
export const ComplexNested: Story = {
  args: {
    schema: complexNestedSchema,
    formData: complexNestedData,
    onChange: (data) => console.log('Complex data changed:', data),
  },
};

// Schema with array containing objects that have arrays (nested arrays focus)
const nestedArraysSchema: RJSFSchema = {
  type: 'object',
  title: 'Quiz Builder',
  properties: {
    quizTitle: {
      type: 'string',
      title: 'Quiz Title',
    },
    questions: {
      type: 'array',
      title: 'Questions',
      items: {
        type: 'object',
        properties: {
          questionText: {
            type: 'string',
            title: 'Question',
          },
          questionType: {
            type: 'string',
            title: 'Type',
            oneOf: [
              { const: 'single', title: 'Single Choice' },
              { const: 'multiple', title: 'Multiple Choice' },
              { const: 'text', title: 'Free Text' },
            ],
          },
          required: {
            type: 'boolean',
            title: 'Required',
          },
          // Array inside array item
          answers: {
            type: 'array',
            title: 'Answers',
            items: {
              type: 'object',
              properties: {
                text: {
                  type: 'string',
                  title: 'Answer Text',
                },
                isCorrect: {
                  type: 'boolean',
                  title: 'Correct',
                },
                points: {
                  type: 'integer',
                  title: 'Points',
                  minimum: 0,
                  maximum: 100,
                },
              },
              required: ['text'],
            },
          },
        },
        required: ['questionText', 'questionType'],
      },
    },
  },
};

const nestedArraysData = {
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
};

/**
 * Schema focused on nested arrays - arrays containing objects with their own arrays.
 * Useful for testing how well the form handles multiple levels of array nesting.
 */
export const NestedArrays: Story = {
  args: {
    schema: nestedArraysSchema,
    formData: nestedArraysData,
    onChange: (data) => console.log('Quiz data changed:', data),
  },
};

// Schema from user's test case - mixed primitives, arrays, and nested objects
const mixedNestedSchema: RJSFSchema = {
  type: 'object',
  properties: {
    content: {
      type: 'string',
    },
    tag: {
      type: 'string',
      enum: ['p', 'h1', 'h2', 'h3', 'span'],
    },
    foo: {
      type: 'array',
      title: 'Foo Array',
      items: {
        type: 'string',
      },
    },
    blub: {
      type: 'object',
      title: 'Blub Object',
      properties: {
        bar: {
          type: 'string',
        },
        baz: {
          type: 'number',
        },
        xyz: {
          type: 'array',
          title: 'XYZ Array',
          items: {
            type: 'object',
            properties: {
              bla: {
                type: 'boolean',
              },
              qux: {
                type: 'array',
                title: 'Qux Array',
                items: {
                  type: 'string',
                },
              },
            },
            required: ['qux'],
          },
        },
      },
      required: ['bar', 'baz', 'xyz'],
    },
  },
  required: ['content', 'tag', 'foo', 'blub'],
};

const mixedNestedData = {
  content: 'Hello World',
  tag: 'h1',
  foo: ['item1', 'item2'],
  blub: {
    bar: 'bar value',
    baz: 42,
    xyz: [
      {
        qux: ['qux1', 'qux2'],
      },
    ],
  },
};

/**
 * Test case for mixed primitives, arrays, and nested objects.
 * Structure:
 * - content (string) - in Panel
 * - tag (enum) - in Panel
 * - foo (string array) - as Collapsible outside Panel
 * - blub (object) - as Collapsible outside Panel
 *   - bar (string)
 *   - baz (number)
 *   - xyz (array of objects)
 *     - qux (string array)
 */
export const MixedNested: Story = {
  args: {
    schema: mixedNestedSchema,
    formData: mixedNestedData,
    onChange: (data) => console.log('Mixed nested changed:', data),
  },
};
