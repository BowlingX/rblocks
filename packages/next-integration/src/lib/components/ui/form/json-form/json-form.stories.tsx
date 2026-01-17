import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import JsonForm from './json-form';

/**
 * A JSON form renderer that generates forms from JSON Schema using RJSF and custom field components
 */
const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JsonForm',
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
