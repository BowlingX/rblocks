import { useState } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import {
  componentSchemaToFormSchemaProps,
  createCustomField,
  defineComponent,
  defineResolverInput,
  field,
} from '#schema'
import { AsyncCombobox } from '#ui/form/combobox'

import type { CustomControlProps } from '../json-form.js'

import {
  CustomControlProvider,
  JsonForm,
  defineCustomControls,
} from '../json-form.js'
import { ExternalDataProvider } from '../theme/external-data-context.js'

/**
 * Demonstrates custom controls for JSON forms.
 * Custom controls allow fields to use application-specific widgets while
 * the form system handles labels, descriptions, and validation.
 */
const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/Custom Controls',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const allCountries = [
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
  { value: 'ca', label: 'Canada' },
  { value: 'mx', label: 'Mexico' },
  { value: 'in', label: 'India' },
  { value: 'cn', label: 'China' },
]

async function searchCountries(query: string) {
  await new Promise((r) => setTimeout(r, 200))
  return allCountries.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase()),
  )
}

async function resolveCountries(values: string[]) {
  return allCountries.filter((c) => values.includes(c.value))
}

function CountryPicker({
  value,
  onChange,
  onFocus,
  onBlur,
  id,
  disabled,
  readOnly,
  placeholder,
}: CustomControlProps<string | null>) {
  return (
    <AsyncCombobox
      id={id}
      search={searchCountries}
      resolve={(vals) => resolveCountries(vals)}
      value={value}
      onValueChange={onChange}
      placeholder={placeholder ?? 'Search countries…'}
      disabled={disabled}
      readOnly={readOnly}
      clearable
      onClear={() => onChange(null)}
      minChars={1}
      inputProps={{ onFocus, onBlur }}
    />
  )
}

function CountryMultiPicker({
  value,
  onChange,
  onFocus,
  onBlur,
  id,
  disabled,
  readOnly,
  placeholder,
}: CustomControlProps<string[]>) {
  return (
    <AsyncCombobox<string, true>
      id={id}
      search={searchCountries}
      resolve={resolveCountries}
      value={value ?? []}
      onValueChange={onChange}
      placeholder={placeholder ?? 'Search countries…'}
      disabled={disabled}
      readOnly={readOnly}
      multiple
      minChars={1}
      inputProps={{ onFocus, onBlur }}
    />
  )
}

const customControls = defineCustomControls({
  countryPicker: CountryPicker,
  countryMultiPicker: CountryMultiPicker,
})

const customField = createCustomField<typeof customControls>()

const singleSelectForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'customSingle',
    props: field.object({
      country: customField(field.string().nullable(), {
        label: 'Country',
        description: 'Pick a country using async search',
        control: { name: 'countryPicker' },
      }),
      name: field.string({ label: 'Name' }),
    }),
  }),
)

/**
 * Single-value custom control using an async combobox for country selection.
 * The field label and description are handled by the form system.
 */
export const SingleSelect: Story = {
  render: function Render() {
    const [formData, setFormData] = useState({ country: 'de', name: '' })
    return (
      <CustomControlProvider controls={customControls}>
        <JsonForm
          schema={singleSelectForm.jsonSchema}
          uiSchema={singleSelectForm.uiSchema}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </CustomControlProvider>
    )
  },
}

const multiSelectForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'customMulti',
    props: field.object({
      visitedCountries: customField(field.array(field.string()), {
        label: 'Visited Countries',
        description: 'Select countries you have visited',
        control: { name: 'countryMultiPicker' },
      }),
    }),
  }),
)

/**
 * Multi-value custom control using an async combobox with chips.
 */
export const MultiSelect: Story = {
  render: function Render() {
    const [formData, setFormData] = useState({
      visitedCountries: ['us', 'jp'],
    })
    return (
      <CustomControlProvider controls={customControls}>
        <JsonForm
          schema={multiSelectForm.jsonSchema}
          uiSchema={multiSelectForm.uiSchema}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </CustomControlProvider>
    )
  },
}

const combinedForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'customCombined',
    props: field.object({
      title: field.string({ label: 'Title' }),
      country: customField(field.string().nullable(), {
        label: 'Country',
        description: 'Pick a country using async search',
        control: { name: 'countryPicker' },
      }),
      visitedCountries: customField(field.array(field.string()), {
        label: 'Visited Countries',
        description: 'Select countries you have visited',
        control: { name: 'countryMultiPicker' },
      }),
      notes: field.string({ label: 'Notes' }),
    }),
  }),
)

/**
 * Mixed form combining standard fields with custom controls.
 * Shows that custom controls integrate seamlessly alongside native widgets.
 */
export const MixedWithStandardFields: Story = {
  render: function Render() {
    const [formData, setFormData] = useState({
      title: 'My Trip',
      country: 'de',
      visitedCountries: ['us', 'jp'],
      notes: '',
    })
    return (
      <CustomControlProvider controls={customControls}>
        <JsonForm
          schema={combinedForm.jsonSchema}
          uiSchema={combinedForm.uiSchema}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </CustomControlProvider>
    )
  },
}

const testPlainAuthorInput = defineResolverInput<{
  name: string
  bio: string
}>()({
  name: 'authors',
  input: field.object(
    { authorId: field.string({ label: 'Author ID' }) },
    { label: 'Abc', description: 'Author ID' },
  ),
})

const externalPlainForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'externalPlain',
    props: field.object({
      title: field.string({ label: 'Title' }),
      author: field.external(testPlainAuthorInput),
      notes: field.string({ label: 'Notes' }).nullable(),
      other: field.object(
        {
          name: field.string({ label: 'Name' }),
          bio: field.string({ label: 'Bio' }),
        },
        { label: 'Other', description: 'Additional details' },
      ),
    }),
  }),
)

/**
 * External field with a plain text input for comparison.
 */
export const ExternalPlainInput: Story = {
  render: function Render() {
    const [formData, setFormData] = useState({
      title: 'My Article',
      author: { authorId: 'author-1' },
      notes: null,
    })
    return (
      <ExternalDataProvider
        externalData={{
          author: {
            status: 'resolved',
            data: { name: 'Jane Doe', bio: 'Writer and traveler' },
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
          schema={externalPlainForm.jsonSchema}
          uiSchema={externalPlainForm.uiSchema}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </ExternalDataProvider>
    )
  },
}

const testAuthorInput = defineResolverInput<{
  name: string
  bio: string
}>()({
  name: 'authors',
  input: customField(field.string().nullable(), {
    label: 'Author',
    description: 'Search for an author by country',
    control: { name: 'countryPicker' },
  }),
})

const externalWithCustomControlForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'externalWithCustom',
    props: field.object({
      title: field.string({ label: 'Title' }),
      author: field.external(testAuthorInput),
      notes: field.string({ label: 'Notes' }).nullable(),
    }),
  }),
)

/**
 * External field whose input uses a custom control.
 * The authorId input renders as a CountryPicker instead of a plain text field.
 */
export const ExternalWithCustomControls: Story = {
  render: function Render() {
    const [formData, setFormData] = useState({
      title: 'My Article',
      author: { authorId: 'de' },
      notes: null,
    })
    return (
      <ExternalDataProvider
        externalData={{
          author: {
            status: 'resolved',
            data: { name: 'Jane Doe', bio: 'Writer and traveler' },
            error: undefined,
            input: { authorId: 'de' },
            inputKey: '{"authorId":"de"}',
          },
        }}
        onRefreshField={() => {}}
        staleFields={[]}
        hasExternalFields={true}
        onRefreshNode={() => {}}
      >
        <CustomControlProvider controls={customControls}>
          <JsonForm
            schema={externalWithCustomControlForm.jsonSchema}
            uiSchema={externalWithCustomControlForm.uiSchema}
            formData={formData}
            onChange={(data) => setFormData(data.formData as typeof formData)}
          />
        </CustomControlProvider>
      </ExternalDataProvider>
    )
  },
}
