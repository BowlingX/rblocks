import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderJsonForm } from './test-utils.js'

describe('JsonForm Widgets', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Text Input Widget', () => {
    const stringSchema: RJSFSchema = {
      type: 'object',
      properties: {
        name: { type: 'string', title: 'Name' },
      },
    }

    it('should render text input', () => {
      renderJsonForm({ schema: stringSchema })

      expect(screen.getByRole('textbox')).toBeInTheDocument()
      expect(screen.getByText('Name')).toBeInTheDocument()
    })

    it('should display initial value', () => {
      renderJsonForm({ schema: stringSchema, formData: { name: 'John Doe' } })

      expect(screen.getByRole('textbox')).toHaveValue('John Doe')
    })

    it('should call onChange when typing', async () => {
      const onChange = vi.fn()
      renderJsonForm({ schema: stringSchema, onChange })

      const input = screen.getByRole('textbox')
      await userEvent.type(input, 'Test')

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.name).toBe('Test')
      })
    })

    it('should handle placeholder', () => {
      const schemaWithPlaceholder: RJSFSchema = {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Name' },
        },
      }
      const uiSchema: UiSchema = {
        name: { 'ui:placeholder': 'Enter your name' },
      }

      renderJsonForm({ schema: schemaWithPlaceholder, uiSchema })

      expect(screen.getByRole('textbox')).toHaveAttribute(
        'placeholder',
        'Enter your name',
      )
    })

    it('should handle disabled state', () => {
      const uiSchema: UiSchema = { name: { 'ui:disabled': true } }

      renderJsonForm({ schema: stringSchema, uiSchema })

      expect(screen.getByRole('textbox')).toBeDisabled()
    })

    it('should handle readonly state', () => {
      const uiSchema: UiSchema = { name: { 'ui:readonly': true } }

      renderJsonForm({ schema: stringSchema, uiSchema })

      expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
    })

    it('should validate required field', async () => {
      // Test validation through onChange callback's errors array
      // Note: The error popover UI is rendered via ErrorsPopoverTrigger in Panel,
      // which is not part of this unit test. Here we verify the form detects errors.
      const onChange = vi.fn()
      const requiredSchema: RJSFSchema = {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Name' },
        },
        required: ['name'],
      }

      renderJsonForm({ schema: requiredSchema, formData: {}, onChange })

      const input = screen.getByRole('textbox')
      await userEvent.type(input, 'a')
      await userEvent.clear(input)

      // Wait for onChange to be called with errors
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        // Form should have errors for the required field
        expect(lastCall.errors.length).toBeGreaterThan(0)
      })
    })
  })

  describe('Number Field Widget', () => {
    const numberSchema: RJSFSchema = {
      type: 'object',
      properties: {
        age: { type: 'number', title: 'Age' },
      },
    }

    it('should render number input', () => {
      renderJsonForm({ schema: numberSchema })

      // Base UI NumberField renders as textbox with scrubbing functionality
      expect(screen.getByRole('textbox')).toBeInTheDocument()
      expect(screen.getByText('Age')).toBeInTheDocument()
    })

    it('should display initial value', () => {
      renderJsonForm({ schema: numberSchema, formData: { age: 25 } })

      // Base UI NumberField displays the value as text
      expect(screen.getByRole('textbox')).toHaveValue('25')
    })

    it('should call onChange when changing value', async () => {
      const onChange = vi.fn()
      renderJsonForm({ schema: numberSchema, onChange, formData: { age: 0 } })

      const input = screen.getByRole('textbox')
      await userEvent.clear(input)
      await userEvent.type(input, '30')

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })

    it('should render increment/decrement buttons', () => {
      renderJsonForm({ schema: numberSchema })

      // Should have increment and decrement buttons
      const buttons = screen.getAllByRole('button')
      expect(buttons.length).toBeGreaterThanOrEqual(2)
    })

    it('should render the unit from ui:options', () => {
      renderJsonForm({
        schema: numberSchema,
        uiSchema: { age: { 'ui:options': { unit: 'kg' } } },
      })

      expect(screen.getByText('kg')).toBeInTheDocument()
    })

    it('should enforce minimum value with decrement button', async () => {
      // NumberField enforces min/max constraints at the widget level
      const onChange = vi.fn()
      const minSchema: RJSFSchema = {
        type: 'object',
        properties: {
          age: { type: 'number', title: 'Age', minimum: 0 },
        },
      }

      renderJsonForm({ schema: minSchema, formData: { age: 1 }, onChange })

      // Find decrement button and click it twice (to try going below 0)
      const buttons = screen.getAllByRole('button')
      const decrementButton = buttons[1]! // Second button is decrement
      await userEvent.click(decrementButton)
      await userEvent.click(decrementButton)

      // Wait for onChange to be called - value should stop at minimum (0)
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        // Value should be at minimum, not negative
        expect(lastCall.formData.age).toBe(0)
      })
    })

    it('should clamp value to maximum', async () => {
      // NumberField clamps values to min/max constraints at the widget level
      const onChange = vi.fn()
      const maxSchema: RJSFSchema = {
        type: 'object',
        properties: {
          age: { type: 'number', title: 'Age', maximum: 120 },
        },
      }

      renderJsonForm({ schema: maxSchema, formData: { age: 50 }, onChange })

      const input = screen.getByRole('textbox')
      await userEvent.clear(input)
      await userEvent.type(input, '150')

      // Wait for onChange to be called - value should be clamped to maximum (120)
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        // Value should be clamped to maximum
        expect(lastCall.formData.age).toBe(120)
      })
    })

    it('should handle integer type', () => {
      const integerSchema: RJSFSchema = {
        type: 'object',
        properties: {
          count: { type: 'integer', title: 'Count' },
        },
      }

      renderJsonForm({ schema: integerSchema, formData: { count: 10 } })

      expect(screen.getByRole('textbox')).toHaveValue('10')
    })
  })

  describe('Checkbox/Switch Widget', () => {
    const booleanSchema: RJSFSchema = {
      type: 'object',
      properties: {
        active: { type: 'boolean', title: 'Active' },
      },
    }

    it('should render switch', () => {
      renderJsonForm({ schema: booleanSchema })

      expect(screen.getByRole('switch')).toBeInTheDocument()
      expect(screen.getByText('Active')).toBeInTheDocument()
    })

    it('should display initial checked state', () => {
      renderJsonForm({ schema: booleanSchema, formData: { active: true } })

      const switchElement = screen.getByRole('switch')
      expect(switchElement).toHaveAttribute('aria-checked', 'true')
    })

    it('should display initial unchecked state', () => {
      renderJsonForm({ schema: booleanSchema, formData: { active: false } })

      const switchElement = screen.getByRole('switch')
      expect(switchElement).toHaveAttribute('aria-checked', 'false')
    })

    it('should toggle when clicked', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: booleanSchema,
        formData: { active: false },
        onChange,
      })

      const switchElement = screen.getByRole('switch')
      await userEvent.click(switchElement)

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.active).toBe(true)
      })
    })

    it('should handle disabled state', () => {
      const uiSchema: UiSchema = { active: { 'ui:disabled': true } }

      renderJsonForm({ schema: booleanSchema, uiSchema })

      const switchElement = screen.getByRole('switch')
      expect(switchElement).toHaveAttribute('data-disabled', '')
    })
  })

  describe('Select Widget', () => {
    // RJSF v5 uses enum values as labels when enumNames not provided
    const enumSchema: RJSFSchema = {
      type: 'object',
      properties: {
        color: {
          type: 'string',
          title: 'Color',
          enum: ['red', 'green', 'blue'],
        },
      },
    }

    it('should render select', () => {
      renderJsonForm({ schema: enumSchema })

      expect(screen.getByRole('combobox')).toBeInTheDocument()
      expect(screen.getByText('Color')).toBeInTheDocument()
    })

    it('should display initial value', async () => {
      renderJsonForm({ schema: enumSchema, formData: { color: 'green' } })

      const select = screen.getByRole('combobox')
      await waitFor(() => {
        expect(select).toHaveTextContent('green')
      })
    })

    it('should open dropdown when clicked', async () => {
      renderJsonForm({ schema: enumSchema })

      const select = screen.getByRole('combobox')
      await userEvent.click(select)

      await waitFor(() => {
        expect(screen.getByRole('listbox')).toBeInTheDocument()
      })
    })

    it('should change value when option selected', async () => {
      const onChange = vi.fn()
      renderJsonForm({ schema: enumSchema, onChange })

      const select = screen.getByRole('combobox')
      await userEvent.click(select)

      await waitFor(() => {
        expect(screen.getByRole('listbox')).toBeInTheDocument()
      })

      const blueOption = screen.getByRole('option', { name: 'blue' })
      await userEvent.click(blueOption)

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.color).toBe('blue')
      })
    })

    it('should handle disabled state', () => {
      const uiSchema: UiSchema = { color: { 'ui:disabled': true } }

      renderJsonForm({ schema: enumSchema, uiSchema })

      expect(screen.getByRole('combobox')).toBeDisabled()
    })
  })

  describe('Radio Widget', () => {
    // RJSF v5 uses enum values as labels when enumNames not provided
    const radioSchema: RJSFSchema = {
      type: 'object',
      properties: {
        size: {
          type: 'string',
          title: 'Size',
          enum: ['small', 'medium', 'large'],
        },
      },
    }

    const uiSchemaWithRadio: UiSchema = {
      size: { 'ui:widget': 'radio' },
    }

    it('should render radio segment buttons when ui:widget is radio', () => {
      renderJsonForm({ schema: radioSchema, uiSchema: uiSchemaWithRadio })

      // Radio widget renders as radiogroup
      expect(screen.getByRole('radiogroup')).toBeInTheDocument()
    })

    it('should display all options as radio buttons', () => {
      renderJsonForm({ schema: radioSchema, uiSchema: uiSchemaWithRadio })

      const radios = screen.getAllByRole('radio')
      expect(radios).toHaveLength(3)
    })

    it('should display initial checked state', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: radioSchema,
        uiSchema: uiSchemaWithRadio,
        formData: { size: 'medium' },
        onChange,
      })

      // Verify the correct radio is checked on initial render
      const radios = screen.getAllByRole('radio')
      expect(radios[1]).toHaveAttribute('data-checked')
      expect(radios[1]).toHaveAttribute('aria-checked', 'true')

      // Click a different option and verify onChange receives correct data
      await userEvent.click(radios[2]!) // Click "large"

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.size).toBe('large')
      })
    })

    it('should change value when option clicked', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: radioSchema,
        uiSchema: uiSchemaWithRadio,
        formData: { size: 'small' },
        onChange,
      })

      const radios = screen.getAllByRole('radio')
      await userEvent.click(radios[2]!) // Click "large"

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.size).toBe('large')
      })
    })

    it('should handle disabled state', () => {
      const uiSchema: UiSchema = {
        size: { 'ui:widget': 'radio', 'ui:disabled': true },
      }

      renderJsonForm({ schema: radioSchema, uiSchema })

      const radios = screen.getAllByRole('radio')
      for (const radio of radios) {
        // Base UI uses aria-disabled attribute
        expect(radio).toHaveAttribute('aria-disabled', 'true')
      }
    })
  })

  describe('Object Field', () => {
    const objectSchema: RJSFSchema = {
      type: 'object',
      properties: {
        person: {
          type: 'object',
          title: 'Person',
          properties: {
            firstName: { type: 'string', title: 'First Name' },
            lastName: { type: 'string', title: 'Last Name' },
            age: { type: 'number', title: 'Age' },
          },
        },
      },
    }

    it('should render nested object fields', () => {
      renderJsonForm({ schema: objectSchema })

      expect(screen.getByText('First Name')).toBeInTheDocument()
      expect(screen.getByText('Last Name')).toBeInTheDocument()
      expect(screen.getByText('Age')).toBeInTheDocument()
    })

    it('should display initial nested values', () => {
      renderJsonForm({
        schema: objectSchema,
        formData: {
          person: { firstName: 'John', lastName: 'Doe', age: 30 },
        },
      })

      // Check that values are present in the form
      const textInputs = screen.getAllByRole('textbox')
      // There are 3 textboxes: firstName, lastName, and age (Base UI NumberField renders as textbox)
      expect(textInputs).toHaveLength(3)
      expect(textInputs[0]).toHaveValue('John')
      expect(textInputs[1]).toHaveValue('Doe')
      expect(textInputs[2]).toHaveValue('30')
    })

    it('should update nested values', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: objectSchema,
        formData: { person: {} },
        onChange,
      })

      const textInputs = screen.getAllByRole('textbox')
      await userEvent.type(textInputs[0]!, 'Jane')

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.person.firstName).toBe('Jane')
      })
    })

    it('should render collapsible for nested objects at root level', async () => {
      renderJsonForm({ schema: objectSchema })

      // Should have a collapsible trigger for the Person object
      const trigger = screen.getByRole('button', { name: /person/iu })
      expect(trigger).toBeInTheDocument()

      // Click to collapse
      await userEvent.click(trigger)

      // Fields should be hidden
      await waitFor(() => {
        expect(screen.queryByText('First Name')).not.toBeInTheDocument()
      })
    })
  })

  describe('Deep Nested Objects (Popovers)', () => {
    const deepNestedSchema: RJSFSchema = {
      type: 'object',
      properties: {
        outer: {
          type: 'object',
          title: 'Outer',
          properties: {
            inner: {
              type: 'object',
              title: 'Inner',
              properties: {
                deep: {
                  type: 'object',
                  title: 'Deep',
                  properties: {
                    value: { type: 'string', title: 'Value' },
                  },
                },
              },
            },
          },
        },
      },
    }

    it('should render deeply nested objects with popovers', () => {
      renderJsonForm({
        schema: deepNestedSchema,
        formData: { outer: { inner: { deep: { value: 'test' } } } },
      })

      // Deep nested objects should render as popovers with preview
      expect(screen.getByText('Outer')).toBeInTheDocument()
    })
  })
  describe('Password Widget', () => {
    const passwordSchema: RJSFSchema = {
      type: 'object',
      properties: {
        password: { type: 'string', title: 'Password' },
      },
    }
    const passwordUiSchema: UiSchema = {
      password: {
        'ui:widget': 'password',
        'ui:autocomplete': 'new-password',
      },
    }

    it('should render a password input with autocomplete', () => {
      renderJsonForm({ schema: passwordSchema, uiSchema: passwordUiSchema })

      const input = screen.getByLabelText('Password')
      expect(input).toHaveAttribute('type', 'password')
      expect(input).toHaveAttribute('autocomplete', 'new-password')
    })
  })
})
