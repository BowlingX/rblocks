import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderJsonForm } from './test-utils.js'

describe('JsonForm Widgets', () => {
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
      // The error popover UI lives in Panel and is out of scope here.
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

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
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

      // Base UI NumberField renders as textbox
      expect(screen.getByRole('textbox')).toBeInTheDocument()
      expect(screen.getByText('Age')).toBeInTheDocument()
    })

    it('should display initial value', () => {
      renderJsonForm({ schema: numberSchema, formData: { age: 25 } })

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
      const onChange = vi.fn()
      const minSchema: RJSFSchema = {
        type: 'object',
        properties: {
          age: { type: 'number', title: 'Age', minimum: 0 },
        },
      }

      renderJsonForm({ schema: minSchema, formData: { age: 1 }, onChange })

      const buttons = screen.getAllByRole('button')
      const decrementButton = buttons[1]!
      await userEvent.click(decrementButton)
      await userEvent.click(decrementButton)

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.age).toBe(0)
      })
    })

    it('should clamp value to maximum', async () => {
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

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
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

    describe('with a comma decimal separator', () => {
      beforeEach(() => {
        Object.defineProperty(navigator, 'languages', {
          value: ['de-DE'],
          configurable: true,
        })
      })

      afterEach(() => {
        Reflect.deleteProperty(navigator, 'languages')
      })

      it('should keep stepping with the keyboard after typing a value', async () => {
        const onChange = vi.fn()
        renderJsonForm({ schema: numberSchema, formData: { age: 1 }, onChange })

        const input = screen.getByRole('textbox')
        await userEvent.clear(input)
        await userEvent.type(input, '5')
        await userEvent.keyboard('{ArrowUp}{ArrowUp}')

        await waitFor(() => {
          expect(input).toHaveValue('7')
        })
        expect(onChange.mock.lastCall?.[0].formData.age).toBe(7)
      })

      it('should step a loaded value with the increment button', async () => {
        const onChange = vi.fn()
        renderJsonForm({ schema: numberSchema, formData: { age: 5 }, onChange })

        const increment = screen.getAllByRole('button')[0]!
        await userEvent.click(increment)
        await userEvent.click(increment)

        await waitFor(() => {
          expect(screen.getByRole('textbox')).toHaveValue('7')
        })
        expect(onChange.mock.lastCall?.[0].formData.age).toBe(7)
      })

      it('should display a loaded decimal', () => {
        renderJsonForm({ schema: numberSchema, formData: { age: 2.5 } })

        expect(screen.getByRole('textbox')).toHaveValue('2.5')
      })
    })
  })

  describe('Number step', () => {
    it('increments by multipleOf', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: {
          type: 'object',
          properties: {
            rating: { type: 'number', title: 'Rating', multipleOf: 0.5 },
          },
        },
        formData: { rating: 1 },
        onChange,
      })

      await userEvent.click(screen.getAllByRole('button')[0]!)

      await waitFor(() => {
        expect(onChange.mock.lastCall?.[0].formData.rating).toBe(1.5)
      })
    })
  })

  describe('Slider Widget', () => {
    const sliderSchema: RJSFSchema = {
      type: 'object',
      properties: {
        opacity: {
          type: 'number',
          title: 'Opacity',
          minimum: 0,
          maximum: 100,
          multipleOf: 5,
        },
      },
    }
    const sliderUi: UiSchema = {
      opacity: { 'ui:widget': 'SliderWidget', 'ui:options': { unit: '%' } },
    }

    it('shows the value with its unit on a slider between the bounds', () => {
      renderJsonForm({
        schema: sliderSchema,
        uiSchema: sliderUi,
        formData: { opacity: 40 },
      })

      const slider = screen.getByRole('slider')
      expect(slider).toHaveAttribute('min', '0')
      expect(slider).toHaveAttribute('max', '100')
      expect(slider).toHaveAttribute('step', '5')
      expect(slider).toHaveAttribute('aria-valuenow', '40')
      expect(screen.getByText('%')).toBeInTheDocument()
    })

    it('steps by multipleOf with the arrow keys', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: sliderSchema,
        uiSchema: sliderUi,
        formData: { opacity: 40 },
        onChange,
      })

      screen.getByRole('slider').focus()
      await userEvent.keyboard('{ArrowRight}')

      await waitFor(() => {
        expect(onChange.mock.lastCall?.[0].formData.opacity).toBe(45)
      })
    })

    it('clears an optional value to its empty value', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: sliderSchema,
        uiSchema: {
          opacity: {
            'ui:widget': 'SliderWidget',
            'ui:options': { emptyValue: { type: 'undefined' } },
          },
        },
        formData: { opacity: 40 },
        onChange,
      })

      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))

      await waitFor(() => {
        expect(onChange.mock.lastCall?.[0].formData.opacity).toBeUndefined()
      })
    })

    it('offers no clear button for a required value', () => {
      renderJsonForm({
        schema: sliderSchema,
        uiSchema: sliderUi,
        formData: { opacity: 40 },
      })

      expect(
        screen.queryByRole('button', { name: 'Clear' }),
      ).not.toBeInTheDocument()
    })
  })

  describe('Date Widget', () => {
    it('limits the input to minDate and maxDate', () => {
      const { container } = renderJsonForm({
        schema: {
          type: 'object',
          properties: { starts: { type: 'string', title: 'Starts' } },
        },
        uiSchema: {
          starts: {
            'ui:widget': 'DateWidget',
            'ui:options': { minDate: '2026-01-01', maxDate: '2026-12-31' },
          },
        },
      })

      const input = container.querySelector('input[type="date"]')
      expect(input).toHaveAttribute('min', '2026-01-01')
      expect(input).toHaveAttribute('max', '2026-12-31')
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

      const radios = screen.getAllByRole('radio')
      expect(radios[1]).toHaveAttribute('data-checked')
      expect(radios[1]).toHaveAttribute('aria-checked', 'true')

      await userEvent.click(radios[2]!)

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
      await userEvent.click(radios[2]!)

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

    it('should disable options listed in ui:enumDisabled', () => {
      const uiSchema: UiSchema = {
        size: { 'ui:widget': 'radio', 'ui:enumDisabled': ['small'] },
      }

      renderJsonForm({ schema: radioSchema, uiSchema })

      const radios = screen.getAllByRole('radio')
      expect(radios[0]).toHaveAttribute('aria-disabled', 'true')
      expect(radios[1]).not.toHaveAttribute('aria-disabled', 'true')
    })

    it('should keep enum values with the same string form apart', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: {
          type: 'object',
          properties: { level: { title: 'Level', enum: [1, '1'] } },
        },
        uiSchema: { level: { 'ui:widget': 'radio' } },
        formData: { level: 1 },
        onChange,
      })

      const radios = screen.getAllByRole('radio')
      expect(radios[0]).toHaveAttribute('aria-checked', 'true')
      expect(radios[1]).toHaveAttribute('aria-checked', 'false')

      await userEvent.click(radios[1]!)

      await waitFor(() => {
        expect(onChange.mock.lastCall?.[0].formData.level).toBe('1')
      })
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

      const textInputs = screen.getAllByRole('textbox')
      // 3 textboxes: the number field also renders as a textbox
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

      const trigger = screen.getByRole('button', { name: /person/iu })
      expect(trigger).toBeInTheDocument()

      await userEvent.click(trigger)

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

  describe('Hidden Widget', () => {
    const hiddenSchema: RJSFSchema = {
      type: 'object',
      properties: {
        rowId: { type: 'string', title: 'Row id' },
        name: { type: 'string', title: 'Name' },
      },
    }
    const hiddenUiSchema: UiSchema = { rowId: { 'ui:widget': 'hidden' } }

    it('renders neither the label nor a visible control', () => {
      renderJsonForm({
        schema: hiddenSchema,
        uiSchema: hiddenUiSchema,
        formData: { rowId: 'abc', name: 'Visible' },
      })

      expect(screen.queryByText('Row id')).not.toBeInTheDocument()
      expect(screen.getByLabelText('Name')).toBeVisible()
    })

    it('keeps the value in the form data', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: hiddenSchema,
        uiSchema: hiddenUiSchema,
        formData: { rowId: 'abc', name: '' },
        onChange,
      })

      await userEvent.type(screen.getByLabelText('Name'), 'x')
      await waitFor(() => {
        expect(onChange.mock.lastCall?.[0].formData.rowId).toBe('abc')
      })
    })
  })

  describe('copy option', () => {
    const copySchema: RJSFSchema = {
      type: 'object',
      properties: {
        token: { type: 'string', title: 'Token' },
        notes: { type: 'string', title: 'Notes' },
      },
    }

    it('adds a copy button to a read-only text field', () => {
      renderJsonForm({
        schema: copySchema,
        uiSchema: {
          token: { 'ui:readonly': true, 'ui:options': { copy: true } },
        },
        formData: { token: 'secret-value' },
      })

      const input = screen.getByLabelText('Token')
      expect(input).toHaveValue('secret-value')
      expect(input).toHaveAttribute('readonly')
      expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible()
    })

    it('adds a copy button to an editable textarea', () => {
      const copyUiSchema: UiSchema = {
        notes: { 'ui:widget': 'TextareaWidget', 'ui:options': { copy: true } },
      }
      renderJsonForm({
        schema: copySchema,
        uiSchema: copyUiSchema,
        formData: { notes: 'first line' },
      })

      const textarea = screen.getByLabelText('Notes')
      expect(textarea).toHaveValue('first line')
      expect(textarea).not.toHaveAttribute('readonly')
      expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible()
    })
  })
})
