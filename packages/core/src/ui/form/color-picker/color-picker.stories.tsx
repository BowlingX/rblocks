import { useState } from 'react'

import type { Decorator } from '@storybook/react-vite'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Field } from '#ui/form/field'

import type { ColorLikeValue, ColorPreset } from './preset-colors.js'

import { ColorPickerInput } from './color-picker-input.js'
import { ColorPicker } from './color-picker.js'

const withFieldWidth: Decorator = (Story) => (
  <div style={{ width: 400 }}>
    <Story />
  </div>
)

/** A color picker with visual area, hex input, and preset search. */
const meta = preview.meta({
  title: 'UI/Form/ColorPicker',
  component: ColorPicker,
  decorators: [
    (Story) => (
      <div style={{ width: 240 }}>
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: '#3b82f6',
  },
})

/** The default presets follow the editor's language. */
export const GermanPresetNames = meta.story({
  parameters: { a11y: { test: 'todo' } },
  globals: { locale: 'de' },
  args: { defaultValue: '#3b82f6' },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Blau'),
    ).toBeInTheDocument()
  },
})

export const WithCssVariable = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 'var(--blocks-primary)',
  },
})

export const CustomPresets = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: '#1e40af',
    presets: [
      { value: '#1e40af', label: 'Brand Primary' },
      { value: '#9333ea', label: 'Brand Secondary' },
      { value: '#059669', label: 'Brand Success' },
      { value: '#dc2626', label: 'Brand Error' },
      { value: '#f5f5f4', label: 'Background' },
      { value: '#1c1917', label: 'Foreground' },
    ],
  },
})

/** Presets can include CSS custom properties. onChange returns the var() string. */
export const CssVariablePresets = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 'var(--blocks-primary)',
    presets: [
      { value: 'var(--blocks-primary)', label: 'Accent' },
      { value: 'var(--blocks-destructive)', label: 'Error' },
      { value: 'var(--blocks-success)', label: 'Success' },
      { value: '#000000', label: 'Black' },
      { value: '#ffffff', label: 'White' },
    ],
  },
})

/** A preset's `swatch` overrides the color shown for its value. */
export const TransparentSwatch = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 'inherit',
    presets: [
      { value: 'inherit', label: 'Inherit', swatch: 'transparent' },
      { value: '#000000', label: 'Black' },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Inherit'),
    ).toBeInTheDocument()
  },
})

const controlledPresets: ColorPreset[] = [
  { value: 'var(--blocks-primary)', label: 'Accent' },
  { value: '#ef4444', label: 'Red' },
  { value: '#3b82f6', label: 'Blue' },
]

const ControlledExample = () => {
  const [color, setColor] = useState<ColorLikeValue>('var(--blocks-primary)')
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <ColorPicker
        value={color}
        onChange={setColor}
        presets={controlledPresets}
      />
      <code style={{ fontSize: 12 }}>{color}</code>
    </div>
  )
}

export const Controlled = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <ControlledExample />,
})

/** Colors with transparency. The alpha slider and hexa output are wired up. */
export const WithTransparency = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: '#3b82f680',
    presets: [
      { value: '#3b82f680', label: 'Blue 50%' },
      { value: '#ef444466', label: 'Red 40%' },
      { value: '#00000000', label: 'Transparent' },
      { value: 'var(--story-transparent-accent)', label: 'Accent 60%' },
    ],
  },
  decorators: [
    (Story) => (
      <div
        style={
          {
            '--story-transparent-accent': 'rgba(139, 92, 246, 0.6)',
          } as React.CSSProperties
        }
      >
        <Story />
      </div>
    ),
  ],
})

/** Only the preset list is shown — no color area, sliders, or hex input. */
export const PresetsOnly = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: '#1e40af',
    presetsOnly: true,
    presets: [
      { value: '#1e40af', label: 'Brand Primary' },
      { value: '#9333ea', label: 'Brand Secondary' },
      { value: '#059669', label: 'Success' },
      { value: '#dc2626', label: 'Error' },
      { value: '#f5f5f4', label: 'Background' },
      { value: '#1c1917', label: 'Foreground' },
    ],
  },
})

export const Clearable = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: '#3b82f6',
    clearable: true,
  },
})

export const Disabled = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: '#3b82f6',
    disabled: true,
  },
})

/** ColorPickerInput inside a Field with required validation. */
export const WithField = meta.story({
  decorators: [withFieldWidth],
  render: () => (
    <Field validationMode="onBlur" name="color" label="Brand Color">
      <ColorPickerInput
        required
        clearable
        presets={[
          { value: '#1e40af', label: 'Brand Primary' },
          { value: '#9333ea', label: 'Brand Secondary' },
          { value: '#059669', label: 'Success' },
          { value: '#dc2626', label: 'Error' },
        ]}
      />
    </Field>
  ),
})

const fieldPresets = [
  { value: '#1e40af', label: 'Brand Primary' },
  { value: '#9333ea', label: 'Brand Secondary' },
] as const

function ValidationField({ mode }: { mode: 'onChange' | 'onBlur' }) {
  return (
    <Field data-testid="field" validationMode={mode} name="color" label="Color">
      <ColorPickerInput required clearable presets={fieldPresets} />
    </Field>
  )
}

type Picked = (field: HTMLElement, trigger: HTMLElement) => void

const showsPreset: Picked = (_field, trigger) =>
  expect(trigger).toHaveTextContent('Brand Primary')

async function pickPreset(canvasElement: HTMLElement, picked: Picked) {
  const canvas = within(canvasElement)
  const body = within(canvasElement.ownerDocument.body)
  const field = canvas.getByTestId('field')
  const trigger = canvas.getByRole('combobox', { name: 'Color' })

  await userEvent.click(trigger)
  await userEvent.click(await body.findByText('Brand Primary'))
  await waitFor(() => picked(field, trigger))

  return { canvas, body, field, trigger }
}

async function pickPresetThenClear(canvasElement: HTMLElement, picked: Picked) {
  const { canvas, field, trigger } = await pickPreset(canvasElement, picked)
  await userEvent.keyboard('{Escape}')
  await userEvent.click(await canvas.findByLabelText('Clear color'))

  return { field, trigger }
}

/** Validates on change: selecting a preset then clearing marks the field invalid. */
export const ValidationOnChange = meta.story({
  decorators: [withFieldWidth],
  render: () => <ValidationField mode="onChange" />,
  play: async ({ canvasElement }) => {
    const { field } = await pickPresetThenClear(canvasElement, (field) =>
      expect(field).toHaveAttribute('data-dirty', ''),
    )

    await waitFor(() => {
      expect(field).toHaveAttribute('data-invalid', '')
    })
  },
})

/** Validates on blur: opening the popover while invalid must not reset validation. */
export const ValidationOnBlur = meta.story({
  decorators: [withFieldWidth],
  render: () => <ValidationField mode="onBlur" />,
  play: async ({ canvasElement }) => {
    const { field, trigger } = await pickPresetThenClear(
      canvasElement,
      showsPreset,
    )

    await userEvent.tab()
    await waitFor(() => {
      expect(field).toHaveAttribute('data-invalid', '')
    })

    await userEvent.click(trigger)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => {
      expect(field).toHaveAttribute('data-invalid', '')
    })
  },
})

/** Cleared while its popup is open, the field still reports the missing color on blur. */
export const ValidationAfterClearingOpen = meta.story({
  decorators: [withFieldWidth],
  render: () => <ValidationField mode="onBlur" />,
  play: async ({ canvasElement }) => {
    const { canvas, body, field, trigger } = await pickPreset(
      canvasElement,
      showsPreset,
    )
    const search = () => body.queryByPlaceholderText('Search colors...')
    await waitFor(() => expect(search()).not.toBeInTheDocument())

    await userEvent.click(trigger)
    await waitFor(() => expect(search()).toBeVisible())
    await userEvent.click(canvas.getByLabelText('Clear color'))
    await waitFor(() => expect(search()).not.toBeInTheDocument())

    await userEvent.tab()
    await waitFor(() => {
      expect(field).toHaveAttribute('data-invalid', '')
    })
  },
})

/**
 * Readonly color picker — shows the selected color but prevents changes
 */
export const Readonly = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    value: '#3b82f6',
    readOnly: true,
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox'))
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByPlaceholderText('#000000')).toBeDisabled()
  },
})
