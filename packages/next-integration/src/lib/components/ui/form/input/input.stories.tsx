import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { AlertCircle } from '@untitledui/icons/AlertCircle';
import { CheckCircle } from '@untitledui/icons/CheckCircle';
import { Mail01 } from '@untitledui/icons/Mail01';
import { SearchMd } from '@untitledui/icons/SearchMd';
import { useState } from 'react';
import { ThemeProvider } from '../../theme';
import { Input } from './input';

/**
 * Enhanced input component with support for start/end adornments (icons),
 * and clearable functionality. Built on Base UI Input.
 */
const meta: Meta<typeof Input> = {
  title: 'UI/Form/Input',
  component: Input,
  parameters: {
    layout: 'padded',
  },
  decorators: [
    (Story) => (
      <ThemeProvider>
        <div style={{ maxWidth: 300 }}>
          <Story />
        </div>
      </ThemeProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof Input>;

/**
 * Basic input without any adornments.
 */
export const Default: Story = {
  args: {
    placeholder: 'Enter text...',
  },
};

/**
 * Input with a start adornment icon (e.g., search icon).
 */
export const WithStartAdornment: Story = {
  args: {
    placeholder: 'Search...',
    startAdornment: <SearchMd />,
  },
};

/**
 * Input with an end adornment icon (e.g., email icon).
 */
export const WithEndAdornment: Story = {
  args: {
    placeholder: 'Enter email...',
    endAdornment: <Mail01 />,
  },
};

/**
 * Input with both start and end adornments.
 */
export const WithBothAdornments: Story = {
  args: {
    placeholder: 'Search emails...',
    startAdornment: <SearchMd />,
    endAdornment: <Mail01 />,
  },
};

/**
 * Clearable input that shows a clear button when there's a value.
 */
export const Clearable: Story = {
  render: function ClearableStory() {
    const [value, setValue] = useState('Some text to clear');

    return (
      <Input
        placeholder="Type something..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        clearable
        onClear={() => setValue('')}
      />
    );
  },
};

/**
 * Search input with start adornment icon and clearable functionality.
 */
export const SearchInput: Story = {
  render: function SearchInputStory() {
    const [value, setValue] = useState('');

    return (
      <Input
        placeholder="Search..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        startAdornment={<SearchMd />}
        clearable
        onClear={() => setValue('')}
      />
    );
  },
};

/**
 * Input with validation error state.
 * The end adornment can be used for validation icons.
 */
export const WithValidationError: Story = {
  render: function ValidationErrorStory() {
    return (
      <Input
        placeholder="Enter email..."
        defaultValue="invalid-email"
        data-invalid=""
        endAdornment={
          <AlertCircle style={{ color: 'var(--blocks-color-error)' }} />
        }
      />
    );
  },
};

/**
 * Input with validation success state.
 */
export const WithValidationSuccess: Story = {
  render: function ValidationSuccessStory() {
    return (
      <Input
        placeholder="Enter email..."
        defaultValue="valid@email.com"
        data-valid=""
        endAdornment={
          <CheckCircle style={{ color: 'var(--blocks-color-success)' }} />
        }
      />
    );
  },
};

/**
 * Clearable input with validation end adornment.
 * Shows that clear button and validation icon can coexist.
 */
export const ClearableWithValidation: Story = {
  render: function ClearableValidationStory() {
    const [value, setValue] = useState('valid@email.com');
    const isValid = value.includes('@');

    return (
      <Input
        placeholder="Enter email..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        clearable
        onClear={() => setValue('')}
        endAdornment={
          isValid ? (
            <CheckCircle style={{ color: 'var(--blocks-color-success)' }} />
          ) : (
            <AlertCircle style={{ color: 'var(--blocks-color-error)' }} />
          )
        }
        data-invalid={!isValid ? '' : undefined}
        data-valid={isValid ? '' : undefined}
      />
    );
  },
};

/**
 * Disabled input.
 */
export const Disabled: Story = {
  args: {
    placeholder: 'Disabled input',
    disabled: true,
    startAdornment: <SearchMd />,
  },
};

/**
 * Input with all features combined.
 */
export const AllFeatures: Story = {
  render: function AllFeaturesStory() {
    const [value, setValue] = useState('Hello world');

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Input placeholder="Basic input" />
        <Input
          placeholder="With start adornment"
          startAdornment={<SearchMd />}
        />
        <Input placeholder="With end adornment" endAdornment={<Mail01 />} />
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
          startAdornment={<SearchMd />}
          clearable
          onClear={() => setValue('')}
        />
        <Input placeholder="Disabled" disabled startAdornment={<SearchMd />} />
      </div>
    );
  },
  decorators: [
    (Story) => (
      <ThemeProvider>
        <div style={{ maxWidth: 300 }}>
          <Story />
        </div>
      </ThemeProvider>
    ),
  ],
};
