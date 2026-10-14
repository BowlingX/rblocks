import { useState } from 'react'

import { expect, userEvent, within } from 'storybook/test'
import * as z from 'zod'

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

const providerStubs = {
  onRefreshField: () => {},
  staleFields: [],
  hasExternalFields: true,
  onRefreshNode: () => {},
}

const externalOf = (name: string, input: z.ZodType) =>
  field.external(defineResolverInput<unknown>()({ name, input }))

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
        {...providerStubs}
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
        {...providerStubs}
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

/** A failed resolve shows a warning whose popover has the message and the details to copy. */
export const ResolveError = meta.story({
  render: () => (
    <ExternalDataProvider
      externalData={{
        author: {
          status: 'error',
          data: undefined,
          error: new Error('Upstream timed out'),
          input: 'author-1',
          inputKey: '"author-1"',
        },
      }}
      {...providerStubs}
    >
      <JsonForm
        schema={stringExternalForm.jsonSchema}
        uiSchema={stringExternalForm.uiSchema}
        validator={stringExternalForm.validator}
        formData={{ title: 'My Article', author: 'author-1' }}
      />
    </ExternalDataProvider>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Could not load' }),
    )
    const popup = within(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', {
        name: 'Could not load',
      }),
    )
    expect(popup.getByText('Upstream timed out')).toBeInTheDocument()
    expect(
      popup.getByRole('button', { name: 'Copy details' }),
    ).toBeInTheDocument()
  },
})

const ownHeaderForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'ownHeaderInputs',
    props: field.object({
      tags: externalOf(
        'tags',
        field.array(field.string({ label: 'Tag' }), { label: 'Tags' }),
      ),
      source: externalOf(
        'source',
        field.union(
          [
            field.object({ id: field.string({ label: 'ID' }) }),
            field.object({ slug: field.string({ label: 'Slug' }) }),
          ],
          { label: 'Source', optionLabels: ['By ID', 'By slug'] },
        ),
      ),
      headers: externalOf(
        'headers',
        field.record(field.string(), { label: 'Headers' }),
      ),
      mode: externalOf(
        'mode',
        field.enum({
          label: 'Mode',
          widget: 'radio',
          options: [
            { value: 'live', label: 'Live' },
            { value: 'draft', label: 'Draft' },
          ],
        }),
      ),
    }),
  }),
)

/** Array, union, record and radio inputs show the refresh button in their own header, next to the form's own; record entries edit key and value in one row. */
export const InputsWithOwnHeader = meta.story({
  render: () => (
    <ExternalDataProvider externalData={{}} {...providerStubs}>
      <JsonForm
        schema={ownHeaderForm.jsonSchema}
        uiSchema={ownHeaderForm.uiSchema}
        validator={ownHeaderForm.validator}
        formData={{
          tags: ['news'],
          source: { id: 'a' },
          headers: { accept: 'application/json' },
          mode: 'live',
        }}
      />
    </ExternalDataProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Tags')
    expect(
      canvas.getAllByRole('button', { name: 'Refresh external data' }),
    ).toHaveLength(5)
    expect(canvas.getByRole('button', { name: 'Headers' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(canvas.getByRole('textbox', { name: 'Key' })).toHaveValue('accept')
  },
})
