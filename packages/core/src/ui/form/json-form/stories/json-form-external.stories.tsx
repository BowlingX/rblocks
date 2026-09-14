import { useState } from 'react'

import preview from '#.storybook/preview'
import { defineComponent, defineResolverInput, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { JsonForm } from '../json-form.js'
import { ExternalDataProvider } from '../theme/external-data-provider.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/External Fields',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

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

export const StringInput = meta.story({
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
})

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

export const ObjectInput = meta.story({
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
})
