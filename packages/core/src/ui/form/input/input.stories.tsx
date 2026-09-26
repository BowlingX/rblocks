import { useState } from 'react'

import { CircleAlert, CircleCheck, Mail, Search } from 'lucide-react'

import preview from '#.storybook/preview'
import { CopyButton } from '#ui/copy-button'

import { Input } from './input.js'

/**
 * Enhanced input component with support for start/end adornments (icons),
 * and clearable functionality. Built on Base UI Input.
 */
const meta = preview.meta({
  title: 'UI/Form/Input',
  component: Input,
  parameters: {
    layout: 'padded',
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 300 }}>
        <Story />
      </div>
    ),
  ],
})

/**
 * Basic input without any adornments.
 */
export const Default = meta.story({
  args: {
    placeholder: 'Enter text...',
  },
})

/**
 * Input with a start adornment icon (e.g., search icon).
 */
export const WithStartAdornment = meta.story({
  args: {
    placeholder: 'Search...',
    startAdornment: <Search />,
  },
})

/**
 * Input with an end adornment icon (e.g., email icon).
 */
export const WithEndAdornment = meta.story({
  args: {
    placeholder: 'Enter email...',
    endAdornment: <Mail />,
  },
})

/**
 * Input with both start and end adornments.
 */
export const WithBothAdornments = meta.story({
  args: {
    placeholder: 'Search emails...',
    startAdornment: <Search />,
    endAdornment: <Mail />,
  },
})

/**
 * Clearable input that shows a clear button when there's a value.
 */
export const Clearable = meta.story({
  render: function ClearableStory() {
    const [value, setValue] = useState('Some text to clear')

    return (
      <Input
        placeholder="Type something..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        clearable
        onClear={() => setValue('')}
      />
    )
  },
})

/**
 * Search input with start adornment icon and clearable functionality.
 */
export const SearchInput = meta.story({
  render: function SearchInputStory() {
    const [value, setValue] = useState('')

    return (
      <Input
        placeholder="Search..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        startAdornment={<Search />}
        clearable
        onClear={() => setValue('')}
      />
    )
  },
})

/**
 * Input with validation error state.
 * The end adornment can be used for validation icons.
 */
export const WithValidationError = meta.story({
  render: function ValidationErrorStory() {
    return (
      <Input
        placeholder="Enter email..."
        defaultValue="invalid-email"
        data-invalid=""
        endAdornment={
          <CircleAlert style={{ color: 'var(--blocks-destructive)' }} />
        }
      />
    )
  },
})

/**
 * Input with validation success state.
 */
export const WithValidationSuccess = meta.story({
  render: function ValidationSuccessStory() {
    return (
      <Input
        placeholder="Enter email..."
        defaultValue="valid@email.com"
        data-valid=""
        endAdornment={
          <CircleCheck style={{ color: 'var(--blocks-success)' }} />
        }
      />
    )
  },
})

/**
 * Clearable input with validation end adornment.
 * Shows that clear button and validation icon can coexist.
 */
export const ClearableWithValidation = meta.story({
  render: function ClearableValidationStory() {
    const [value, setValue] = useState('valid@email.com')
    const isValid = value.includes('@')

    return (
      <Input
        placeholder="Enter email..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        clearable
        onClear={() => setValue('')}
        endAdornment={
          isValid ? (
            <CircleCheck style={{ color: 'var(--blocks-success)' }} />
          ) : (
            <CircleAlert style={{ color: 'var(--blocks-destructive)' }} />
          )
        }
        data-invalid={isValid ? undefined : ''}
        data-valid={isValid ? '' : undefined}
      />
    )
  },
})

/**
 * Disabled input.
 */
export const Disabled = meta.story({
  args: {
    placeholder: 'Disabled input',
    disabled: true,
    startAdornment: <Search />,
  },
})

/** Monospaced, read-only and copyable, for ids and one-time secrets. */
export const MonoWithCopy = meta.story({
  args: {
    'aria-label': 'Client id',
    mono: true,
    readOnly: true,
    value: 'client-8f3k2j',
    endAction: <CopyButton value="client-8f3k2j" />,
  },
})

/**
 * Readonly input — shows a value that cannot be edited.
 */
export const Readonly = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: {
    defaultValue: 'Read-only value',
    readOnly: true,
  },
})

/**
 * Input with all features combined.
 */
export const AllFeatures = meta.story({
  render: function AllFeaturesStory() {
    const [value, setValue] = useState('Hello world')

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Input placeholder="Basic input" />
        <Input placeholder="With start adornment" startAdornment={<Search />} />
        <Input placeholder="With end adornment" endAdornment={<Mail />} />
        <Input
          placeholder="Clearable"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          clearable
          onClear={() => setValue('')}
        />
        <Input
          placeholder="Start adornment + clearable"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          startAdornment={<Search />}
          clearable
          onClear={() => setValue('')}
        />
        <Input placeholder="Disabled" disabled startAdornment={<Search />} />
      </div>
    )
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 300 }}>
        <Story />
      </div>
    ),
  ],
})
