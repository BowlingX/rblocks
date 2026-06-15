import type { ReactElement, ReactNode } from 'react'

import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import {
  type RenderOptions,
  cleanup,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { IntlProvider } from 'react-intl'
import { afterEach, expect } from 'vitest'

import { ThemeProvider } from '#ui/theme'

import { JsonForm } from '../json-form.js'

// Cleanup after each test
afterEach(() => {
  cleanup()
})

interface JsonFormWrapperProps {
  children: ReactNode
}

/**
 * Wrapper component that provides all necessary providers for testing.
 */
function JsonFormWrapper({ children }: JsonFormWrapperProps) {
  return (
    <IntlProvider locale="en" defaultLocale="en">
      <ThemeProvider>{children}</ThemeProvider>
    </IntlProvider>
  )
}

/**
 * Custom render function that wraps components with necessary providers.
 */
export function renderWithProviders(
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) {
  return render(ui, { wrapper: JsonFormWrapper, ...options })
}

interface RenderJsonFormOptions {
  schema: RJSFSchema
  uiSchema?: UiSchema
  formData?: unknown
  onChange?: (data: { formData?: unknown; errors: unknown[] }) => void
  onSubmit?: (data: { formData?: unknown }) => void
  onError?: (errors: unknown[]) => void
}

/**
 * Helper to render a JsonForm with all necessary providers.
 */
export function renderJsonForm({
  schema,
  uiSchema,
  formData,
  onChange,
  onSubmit,
  onError,
}: RenderJsonFormOptions) {
  return renderWithProviders(
    <JsonForm
      schema={schema}
      uiSchema={uiSchema}
      formData={formData}
      onChange={onChange}
      onSubmit={onSubmit}
      onError={onError}
    />,
  )
}

/**
 * Waits for the form-error trigger button to appear, then clicks it to open
 * the error popover.
 */
export async function openErrorPopover() {
  await waitFor(() => {
    expect(
      screen.queryByRole('button', { name: /errors/iu }),
    ).toBeInTheDocument()
  })
  const errorTrigger = screen.getByRole('button', { name: /errors/iu })
  await userEvent.click(errorTrigger)
}

/** Asserts the error popover's `<ul role="list">` is rendered. */
export async function expectErrorListVisible() {
  await waitFor(() => {
    expect(
      screen.getByRole('list', { name: 'Form errors' }),
    ).toBeInTheDocument()
  })
}

/** Asserts the `Field path` breadcrumb contains every provided substring. */
export async function expectFieldPathBreadcrumb(...substrings: string[]) {
  await waitFor(() => {
    const breadcrumb = screen.getAllByRole('navigation', {
      name: 'Field path',
    })[0]!
    for (const substring of substrings) {
      expect(breadcrumb.textContent).toContain(substring)
    }
  })
}

export const REQUIRED_NAME_SCHEMA: RJSFSchema = {
  type: 'object',
  properties: {
    name: { type: 'string', title: 'Name', minLength: 1 },
  },
  required: ['name'],
}

/**
 * Renders `REQUIRED_NAME_SCHEMA` pre-filled with a valid name, then clears
 * the single textbox to drive an onChange validation error.
 */
export async function renderAndClearRequiredName() {
  renderJsonForm({ schema: REQUIRED_NAME_SCHEMA, formData: { name: 'test' } })
  const input = screen.getByRole('textbox')
  await userEvent.clear(input)
  return input
}

interface OpenObjectArrayItemOptions {
  itemNameRegex: RegExp
  fieldNameRegex: RegExp
}

/**
 * Opens the popover for an object-array item, finds the named textbox inside,
 * and clears it to trigger validation.
 */
export async function openObjectArrayItemAndClearField({
  itemNameRegex,
  fieldNameRegex,
}: OpenObjectArrayItemOptions) {
  const itemButton = screen.getByRole('button', { name: itemNameRegex })
  await userEvent.click(itemButton)
  await waitFor(() => {
    expect(
      screen.getByRole('textbox', { name: fieldNameRegex }),
    ).toBeInTheDocument()
  })
  const input = screen.getByRole('textbox', { name: fieldNameRegex })
  await userEvent.clear(input)
  return input
}

/**
 * Common test schemas
 */
export const testSchemas = {
  simpleString: {
    type: 'object',
    properties: {
      name: { type: 'string', title: 'Name' },
    },
  } as RJSFSchema,

  simpleNumber: {
    type: 'object',
    properties: {
      age: { type: 'number', title: 'Age' },
    },
  } as RJSFSchema,

  simpleBoolean: {
    type: 'object',
    properties: {
      active: { type: 'boolean', title: 'Active' },
    },
  } as RJSFSchema,

  simpleEnum: {
    type: 'object',
    properties: {
      color: {
        type: 'string',
        title: 'Color',
        enum: ['red', 'green', 'blue'],
      },
    },
  } as RJSFSchema,

  simpleArray: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        title: 'Items',
        items: {
          type: 'string',
        },
      },
    },
  } as RJSFSchema,

  nestedObject: {
    type: 'object',
    properties: {
      person: {
        type: 'object',
        title: 'Person',
        properties: {
          name: { type: 'string', title: 'Name' },
          age: { type: 'number', title: 'Age' },
        },
      },
    },
  } as RJSFSchema,

  deeplyNested: {
    type: 'object',
    properties: {
      level1: {
        type: 'object',
        title: 'Level 1',
        properties: {
          level2: {
            type: 'object',
            title: 'Level 2',
            properties: {
              level3: {
                type: 'object',
                title: 'Level 3',
                properties: {
                  value: { type: 'string', title: 'Value' },
                },
              },
            },
          },
        },
      },
    },
  } as RJSFSchema,

  arrayWithObjects: {
    type: 'object',
    properties: {
      tasks: {
        type: 'array',
        title: 'Tasks',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string', title: 'Title' },
            completed: { type: 'boolean', title: 'Completed' },
          },
          required: ['title'],
        },
      },
    },
  } as RJSFSchema,

  withValidation: {
    type: 'object',
    properties: {
      email: {
        type: 'string',
        title: 'Email',
        format: 'email',
      },
      age: {
        type: 'number',
        title: 'Age',
        minimum: 0,
        maximum: 120,
      },
    },
    required: ['email'],
  } as RJSFSchema,
}
