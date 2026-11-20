import preview from '#.storybook/preview'
import { ColorPicker } from '#ui/form/color-picker'
import { Combobox } from '#ui/form/combobox'
import { Field } from '#ui/form/field'
import { Input } from '#ui/form/input'
import { NumberField } from '#ui/form/number-field'
import { RadioSegmentButtons } from '#ui/form/radio-segment-buttons'
import { Select } from '#ui/form/select'
import { Slider } from '#ui/form/slider'
import { Switch } from '#ui/form/switch'
import { Textarea } from '#ui/form/textarea'
import { TreeSelect } from '#ui/form/tree-select'
import {
  type StaticDataSourceNode,
  createStaticDataSource,
} from '#ui/tree/adapters'

const meta = preview.meta({
  title: 'UI/Form/States Overview',
  parameters: {
    layout: 'padded',
  },
})

const selectOptions = [
  { label: 'Red', value: 'red' },
  { label: 'Blue', value: 'blue' },
  { label: 'Green', value: 'green' },
] as const

const comboboxOptions = [
  { label: 'Red', value: 'red' },
  { label: 'Blue', value: 'blue' },
  { label: 'Green', value: 'green' },
  { label: 'Yellow', value: 'yellow' },
] as const

const segmentOptions = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
]

const treeDataSource = createStaticDataSource([
  {
    id: 'pages',
    label: 'Pages',
    children: [
      { id: 'home', label: 'Home' },
      { id: 'about', label: 'About' },
    ],
  },
  { id: 'settings', label: 'Settings' },
])

const getTreeNodeLabel = (node: StaticDataSourceNode) => node.label

const fieldStyle = {
  display: 'flex',
  flexDirection: 'column' as const,
  gap: '0.25rem',
  maxWidth: '280px',
}

const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
  gap: '1.5rem',
  alignItems: 'start',
}

function LockedControls({ state }: { state: 'disabled' | 'readOnly' }) {
  const lock = state === 'disabled' ? { disabled: true } : { readOnly: true }
  const text = state === 'disabled' ? 'Disabled value' : 'Read-only value'

  return (
    <div style={gridStyle}>
      <Field name="input" label="Input" style={fieldStyle}>
        <Input defaultValue={text} {...lock} />
      </Field>

      <Field name="textarea" label="Textarea" style={fieldStyle} multiline>
        <Textarea defaultValue={`${text}\non two lines`} {...lock} />
      </Field>

      <Field name="number" label="Number Field" style={fieldStyle}>
        <NumberField defaultValue={42} {...lock} />
      </Field>

      <Field name="slider" label="Slider" style={fieldStyle}>
        <Slider
          value={40}
          min={0}
          max={100}
          step={5}
          unit="%"
          {...lock}
          onValueChange={() => {}}
        />
      </Field>

      <Field name="select" label="Select" style={fieldStyle}>
        <Select
          options={selectOptions}
          value="blue"
          {...lock}
          triggerProps={{ 'aria-label': 'Color' }}
        />
      </Field>

      <Field name="combobox" label="Combobox" style={fieldStyle}>
        <Combobox
          options={comboboxOptions}
          value="blue"
          {...lock}
          onValueChange={() => {}}
        />
      </Field>

      <Field
        name="combobox-multi"
        label="Combobox (Multiple)"
        style={fieldStyle}
      >
        <Combobox
          options={comboboxOptions}
          value={['red', 'blue', 'green']}
          multiple
          {...lock}
          onValueChange={() => {}}
        />
      </Field>

      <Field name="tree-select" label="Tree Select" style={fieldStyle}>
        <TreeSelect
          id={`tree-select-${state.toLowerCase()}`}
          dataSource={treeDataSource}
          getNodeLabel={getTreeNodeLabel}
          value="home"
          {...lock}
          placeholder="Pick a page…"
        />
      </Field>

      <Field name="color" label="Color Picker" style={fieldStyle}>
        <ColorPicker value="#3b82f6" {...lock} />
      </Field>

      <div style={fieldStyle}>
        <Switch label="Switch (off)" {...lock} />
      </div>

      <div style={fieldStyle}>
        <Switch label="Switch (on)" {...lock} defaultChecked />
      </div>

      <div style={fieldStyle}>
        <span
          style={{
            fontSize: 'var(--blocks-font-size-sm)',
            color: 'var(--blocks-foreground)',
            fontWeight: 500,
          }}
        >
          Segment Buttons
        </span>
        <RadioSegmentButtons
          options={segmentOptions}
          value="center"
          onChange={() => {}}
          {...lock}
          aria-label="Alignment"
        />
      </div>
    </div>
  )
}

/**
 * All form controls in their disabled state
 */
export const AllDisabled = meta.story({
  render: () => <LockedControls state="disabled" />,
})

/**
 * All form controls in their error/invalid state within Field
 */
export const AllErrors = meta.story({
  render: () => (
    <div style={gridStyle}>
      <Field name="input" label="Input" error="This field is required">
        <Input defaultValue="Invalid value" />
      </Field>

      <Field name="textarea" label="Textarea" error="Not valid JSON." multiline>
        <Textarea mono defaultValue={'{ "keys": [\n  { "kty": "EC" }\n'} />
      </Field>

      <Field
        name="number"
        label="Number Field"
        error="Must be between 0 and 100"
      >
        <NumberField defaultValue={150} />
      </Field>

      <Field name="slider" label="Slider" error="Must stay below 30">
        <Slider
          value={40}
          min={0}
          max={100}
          step={5}
          unit="%"
          onValueChange={() => {}}
        />
      </Field>

      <Field name="select" label="Select" error="Please select a valid option">
        <Select
          options={selectOptions}
          value={null}
          triggerProps={{ 'aria-label': 'Color' }}
          placeholder="Pick a color..."
        />
      </Field>

      <Field name="combobox" label="Combobox" error="Invalid selection">
        <Combobox
          options={comboboxOptions}
          value="blue"
          onValueChange={() => {}}
        />
      </Field>

      <Field
        name="combobox-multi"
        label="Combobox (Multiple)"
        error="Select at least 2 items"
      >
        <Combobox
          options={comboboxOptions}
          value={['red']}
          multiple
          onValueChange={() => {}}
        />
      </Field>

      <Field name="tree-select" label="Tree Select" error="Please pick a page">
        <TreeSelect
          id="tree-select-error"
          dataSource={treeDataSource}
          getNodeLabel={getTreeNodeLabel}
          value={null}
          placeholder="Pick a page…"
        />
      </Field>

      <Field name="color" label="Color Picker" error="Invalid color value">
        <ColorPicker value="#3b82f6" />
      </Field>

      <Field name="switch" label="Switch" error="Must be accepted">
        <Switch />
      </Field>

      <Field name="segments" label="Segment Buttons" error="Selection required">
        <RadioSegmentButtons
          options={segmentOptions}
          value="center"
          onChange={() => {}}
          aria-label="Alignment"
        />
      </Field>
    </div>
  ),
})

/**
 * All form controls in their readonly state
 */
export const AllReadonly = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <LockedControls state="readOnly" />,
})
