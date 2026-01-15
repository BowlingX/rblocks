import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import JsonForm from './json-form'
import { RJSFSchema } from '@rjsf/utils'

/**
 * A JSON form renderer that generates forms from JSON Schema using RJSF and custom field components
 */
const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JsonForm',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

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
}

const simpleInitialData = {
  firstName: '',
  lastName: '',
}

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
}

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
}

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
}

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
}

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
      console.log('Form submitted:', data)
      alert(`Form submitted with: ${JSON.stringify(data, null, 2)}`)
    },
  },
}
