import { type ChangeEvent, useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  createCustomField,
  defineComponent,
  defineResolverInput,
  field,
} from '#schema'
import { Button } from '#ui/button'
import { AsyncCombobox } from '#ui/form/combobox'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import type { CustomControlProps } from '../json-form.js'

import {
  CustomControlProvider,
  JsonForm,
  defineCustomControls,
} from '../json-form.js'
import { ExternalDataProvider } from '../theme/external-data-provider.js'
import { allCountries } from './__fixtures__/countries.js'

/**
 * Demonstrates custom controls for JSON forms.
 * Custom controls allow fields to use application-specific widgets while
 * the form system handles labels, descriptions, and validation.
 */
const meta = preview.meta({
  title: 'UI/Form/JSONForm/Custom Controls',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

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

function ToggleControl({
  id,
  value,
  onChange,
  onFocus,
  onBlur,
  disabled,
}: CustomControlProps<boolean>) {
  const pressed = value ?? false
  return (
    <Button
      id={id}
      role="switch"
      aria-checked={pressed}
      aria-label="Subscribed"
      variant={pressed ? 'primary' : 'secondary'}
      size="sm"
      disabled={disabled}
      onFocus={onFocus}
      onBlur={onBlur}
      onClick={() => onChange(!pressed)}
    >
      {pressed ? 'On' : 'Off'}
    </Button>
  )
}

interface Coordinates {
  lat: number
  lng: number
}

function coordinateFrom(event: ChangeEvent<HTMLInputElement>) {
  const parsed = event.target.valueAsNumber
  return Number.isNaN(parsed) ? 0 : parsed
}

function CoordinatesControl({
  value,
  onChange,
  onFocus,
  onBlur,
  id,
  disabled,
}: CustomControlProps<Coordinates>) {
  const current = value ?? { lat: 0, lng: 0 }
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <input
        id={id}
        type="number"
        aria-label="Latitude"
        value={current.lat}
        disabled={disabled}
        onChange={(e) => onChange({ ...current, lat: coordinateFrom(e) })}
        onFocus={onFocus}
        onBlur={onBlur}
      />
      <input
        type="number"
        aria-label="Longitude"
        value={current.lng}
        disabled={disabled}
        onChange={(e) => onChange({ ...current, lng: coordinateFrom(e) })}
        onFocus={onFocus}
        onBlur={onBlur}
      />
    </div>
  )
}

const customControls = defineCustomControls({
  countryPicker: CountryPicker,
  countryMultiPicker: CountryMultiPicker,
  subscribed: ToggleControl,
  coordinates: CoordinatesControl,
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
export const SingleSelect = meta.story({
  render: function Render() {
    const [formData, setFormData] = useState({ country: 'de', name: '' })
    return (
      <CustomControlProvider controls={customControls}>
        <JsonForm
          schema={singleSelectForm.jsonSchema}
          uiSchema={singleSelectForm.uiSchema}
          validator={singleSelectForm.validator}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </CustomControlProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Country')).toBeInTheDocument()
    })

    const countryLabel = canvas.getByText('Country').closest('label')!
    const helperTrigger = within(countryLabel).getByRole('button', {
      name: /helper text/iu,
    })
    await userEvent.hover(helperTrigger)

    await waitFor(() => {
      expect(
        body.getByText('Pick a country using async search'),
      ).toBeInTheDocument()
    })
  },
})

const minimalForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'minimalAccessibleControl',
    props: field.object({
      subscribed: customField(field.boolean(), {
        label: 'Subscribed',
        control: { name: 'subscribed' },
      }),
    }),
  }),
)

/**
 * Minimal custom control (a single focusable `<button role="switch">`).
 * Verifies that the field's `<label htmlFor>` aligns with the control's `id`
 * — clicking the label focuses the control — and that the rendered tree
 * passes the axe accessibility scan.
 */
export const MinimalAccessibleControl = meta.story({
  parameters: {
    a11y: { test: 'error' },
  },
  render: function Render() {
    const [formData, setFormData] = useState({ subscribed: false })
    return (
      <CustomControlProvider controls={customControls}>
        <JsonForm
          schema={minimalForm.jsonSchema}
          uiSchema={minimalForm.uiSchema}
          validator={minimalForm.validator}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </CustomControlProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const ownerDoc = canvasElement.ownerDocument

    const labelText = await waitFor(() => canvas.getByText('Subscribed'))
    const labelEl = labelText.closest('label')
    expect(labelEl).not.toBeNull()

    const toggle = canvas.getByRole('switch', { name: 'Subscribed' })
    expect(toggle.id).toBeTruthy()
    expect(labelEl!.getAttribute('for')).toBe(toggle.id)
    expect(toggle.getAttribute('aria-checked')).toBe('false')

    // Clicking the label proves the association is wired: focus lands on
    // the toggle and the click is forwarded to it (aria-checked flips).
    await userEvent.click(labelEl!)
    expect(ownerDoc.activeElement).toBe(toggle)
    await waitFor(() => {
      expect(toggle.getAttribute('aria-checked')).toBe('true')
    })
  },
})

const objectControlForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'customObject',
    props: field.object({
      coordinates: customField(
        field.object({ lat: field.number(), lng: field.number() }),
        {
          label: 'Coordinates',
          description: 'Location of the store',
          control: { name: 'coordinates' },
        },
      ),
    }),
  }),
)

/**
 * Object-valued custom control: the control receives the whole object as its
 * value instead of RJSF rendering one input per property.
 */
export const ObjectValuedControl = meta.story({
  render: function Render() {
    const [formData, setFormData] = useState({
      coordinates: { lat: 52.52, lng: 13.405 },
    })
    return (
      <CustomControlProvider controls={customControls}>
        <JsonForm
          schema={objectControlForm.jsonSchema}
          uiSchema={objectControlForm.uiSchema}
          validator={objectControlForm.validator}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </CustomControlProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // The custom control replaces the default per-property object rendering.
    const lat = await canvas.findByRole('spinbutton', { name: 'Latitude' })
    expect(lat).toHaveValue(52.52)
    expect(canvas.queryByText('lat')).toBeNull()

    await userEvent.clear(lat)
    await userEvent.type(lat, '48.13')
    await waitFor(() => {
      expect(canvas.getByRole('spinbutton', { name: 'Latitude' })).toHaveValue(
        48.13,
      )
    })
    expect(canvas.getByRole('spinbutton', { name: 'Longitude' })).toHaveValue(
      13.405,
    )
  },
})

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
export const MultiSelect = meta.story({
  render: function Render() {
    const [formData, setFormData] = useState({
      visitedCountries: ['us', 'jp'],
    })
    return (
      <CustomControlProvider controls={customControls}>
        <JsonForm
          schema={multiSelectForm.jsonSchema}
          uiSchema={multiSelectForm.uiSchema}
          validator={multiSelectForm.validator}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </CustomControlProvider>
    )
  },
})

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
export const MixedWithStandardFields = meta.story({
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
          validator={combinedForm.validator}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </CustomControlProvider>
    )
  },
})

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
export const ExternalPlainInput = meta.story({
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
          validator={externalPlainForm.validator}
          formData={formData}
          onChange={(data) => setFormData(data.formData as typeof formData)}
        />
      </ExternalDataProvider>
    )
  },
})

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
export const ExternalWithCustomControls = meta.story({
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
            validator={externalWithCustomControlForm.validator}
            formData={formData}
            onChange={(data) => setFormData(data.formData as typeof formData)}
          />
        </CustomControlProvider>
      </ExternalDataProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Author')).toBeInTheDocument()
    })

    const authorLabel = canvas.getByText('Author').closest('label')
    expect(authorLabel).not.toBeNull()
    const helperTrigger = within(authorLabel!).getByRole('button', {
      name: /helper text/iu,
    })
    await userEvent.hover(helperTrigger)

    await waitFor(() => {
      expect(
        body.getByText('Search for an author by country'),
      ).toBeInTheDocument()
    })
  },
})
