import { useState } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  defineResolverInput,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'
import { ExternalDataProvider } from '../theme/external-data-context.js'

const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/External Fields',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const stringInput = defineResolverInput<{ name: string; bio: string }>()({
  name: 'authors',
  input: field.string({ label: 'Author ID' }),
})

const stringExternalForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'stringExternal',
    props: field.object({
      title: field.string({ label: 'Title' }),
      author: field.external(stringInput),
    }),
  }),
)

export const StringInput: Story = {
  render: function Render() {
    const [formData, setFormData] = useState({
      title: 'My Article',
      author: 'author-1',
    })
    return (
      <ExternalDataProvider
        externalData={{
          author: {
            status: 'resolved',
            data: { name: 'Jane Doe', bio: 'Writer' },
            error: undefined,
            input: 'author-1',
            inputKey: '"author-1"',
          },
        }}
        onRefreshField={() => {}}
        staleFields={[]}
        hasExternalFields={true}
        onRefreshNode={() => {}}
      >
        <JsonForm
          schema={stringExternalForm.jsonSchema}
          uiSchema={stringExternalForm.uiSchema}
          validator={stringExternalForm.validator}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </ExternalDataProvider>
    )
  },
}

const objectInput = defineResolverInput<{ name: string; bio: string }>()({
  name: 'authors',
  input: field.object(
    { authorId: field.string({ label: 'Author ID' }) },
    { label: 'Author' },
  ),
})

const objectExternalForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'objectExternal',
    props: field.object({
      title: field.string({ label: 'Title' }),
      author: field.external(objectInput),
    }),
  }),
)

export const ObjectInput: Story = {
  render: function Render() {
    const [formData, setFormData] = useState({
      title: 'My Article',
      author: { authorId: 'author-1' },
    })
    return (
      <ExternalDataProvider
        externalData={{
          author: {
            status: 'resolved',
            data: { name: 'Jane Doe', bio: 'Writer' },
            error: undefined,
            input: { authorId: 'author-1' },
            inputKey: '{"authorId":"author-1"}',
          },
        }}
        onRefreshField={() => {}}
        staleFields={[]}
        hasExternalFields={true}
        onRefreshNode={() => {}}
      >
        <JsonForm
          schema={objectExternalForm.jsonSchema}
          uiSchema={objectExternalForm.uiSchema}
          validator={objectExternalForm.validator}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </ExternalDataProvider>
    )
  },
}
