import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Basics',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

const simpleForm = componentSchemaToFormSchemaProps(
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
export const Simple = meta.story({
  args: {
    schema: simpleForm.jsonSchema,
    uiSchema: simpleForm.uiSchema,
    validator: simpleForm.validator,
    formData: { firstName: '', lastName: '' },
    onChange: fn(),
    onError: fn(),
  },
})

const validationForm = componentSchemaToFormSchemaProps(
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
export const WithValidation = meta.story({
  args: {
    schema: validationForm.jsonSchema,
    uiSchema: validationForm.uiSchema,
    validator: validationForm.validator,
    formData: { email: '', username: '' },
    onChange: fn(),
    onError: fn(),
  },
})

const controlledForm = componentSchemaToFormSchemaProps(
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
      validator={controlledForm.validator}
      formData={formData}
      onChange={handleChange}
    />
  )
}

export const Controlled = meta.story({
  render: () => <ControlledJsonForm />,
})
