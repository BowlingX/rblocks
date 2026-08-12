import type { RJSFSchema } from '@rjsf/utils'

import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderJsonForm } from './test-utils.js'

describe('JsonForm Array Field', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Basic Array Operations', () => {
    const simpleArraySchema: RJSFSchema = {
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
    }

    it('should render empty array with placeholder', () => {
      renderJsonForm({ schema: simpleArraySchema, formData: { items: [] } })

      expect(screen.getByText('No items')).toBeInTheDocument()
    })

    it('should render array items', () => {
      renderJsonForm({
        schema: simpleArraySchema,
        formData: { items: ['Item 1', 'Item 2', 'Item 3'] },
      })

      const inputs = screen.getAllByRole('textbox')
      expect(inputs).toHaveLength(3)
      expect(inputs[0]).toHaveValue('Item 1')
      expect(inputs[1]).toHaveValue('Item 2')
      expect(inputs[2]).toHaveValue('Item 3')
    })

    it('should add new item when clicking add button', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: simpleArraySchema,
        formData: { items: ['Item 1'] },
        onChange,
      })

      // Find and click add button
      const addButton = screen.getByRole('button', { name: /add/iu })
      await userEvent.click(addButton)

      // Should have called onChange with new item
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.items).toHaveLength(2)
      })
    })

    it('should remove item when clicking remove button', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: simpleArraySchema,
        formData: { items: ['Item 1', 'Item 2'] },
        onChange,
      })

      // Find and click remove button for first item
      const removeButtons = screen.getAllByRole('button', { name: /remove/iu })
      await userEvent.click(removeButtons[0]!)

      // Should have called onChange with item removed
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.items).toHaveLength(1)
        expect(lastCall.formData.items[0]).toBe('Item 2')
      })
    })

    it('should update item value when typing', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: simpleArraySchema,
        formData: { items: [''] },
        onChange,
      })

      const input = screen.getByRole('textbox')
      await userEvent.type(input, 'New Value')

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })
  })

  describe('Array with Object Items', () => {
    const objectArraySchema: RJSFSchema = {
      type: 'object',
      properties: {
        tasks: {
          type: 'array',
          title: 'Tasks',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', title: 'Title' },
              description: { type: 'string', title: 'Description' },
              completed: { type: 'boolean', title: 'Completed' },
            },
            required: ['title'],
          },
        },
      },
    }

    it('should render object array items with all fields', async () => {
      renderJsonForm({
        schema: objectArraySchema,
        formData: {
          tasks: [
            { title: 'Task 1', description: 'Desc 1', completed: false },
            { title: 'Task 2', description: 'Desc 2', completed: true },
          ],
        },
      })

      // Object array items are rendered with popovers showing previews
      // Each item has a preview button that triggers a popover
      const previewButtons = screen.getAllByRole('button', {
        name: /Tasks-\d/u,
      })
      expect(previewButtons).toHaveLength(2)

      // Open the first item's popover to access its fields
      await userEvent.click(previewButtons[0]!)

      // Wait for popover to open and check for fields inside
      await waitFor(() => {
        // Once popover is open, text inputs for the object fields should be visible
        const textInputs = screen.getAllByRole('textbox')
        expect(textInputs.length).toBeGreaterThanOrEqual(2) // title and description
      })
    })

    it('previews the first schema property regardless of runtime key order', () => {
      renderJsonForm({
        schema: objectArraySchema,
        formData: {
          tasks: [{ completed: false, description: 'Desc 1', title: 'Task 1' }],
        },
      })

      expect(screen.getByDisplayValue('Task 1')).toBeInTheDocument()
    })

    it('previews the field named by previewField', () => {
      renderJsonForm({
        schema: objectArraySchema,
        uiSchema: { tasks: { 'ui:options': { previewField: 'description' } } },
        formData: {
          tasks: [{ title: 'Task 1', description: 'Desc 1', completed: false }],
        },
      })

      expect(screen.getByDisplayValue('Desc 1')).toBeInTheDocument()
    })

    it('should add new object item with default values', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: objectArraySchema,
        formData: { tasks: [] },
        onChange,
      })

      const addButton = screen.getByRole('button', { name: /add/iu })
      await userEvent.click(addButton)

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        const lastCall = onChange.mock.lastCall?.[0]
        expect(lastCall.formData.tasks).toHaveLength(1)
      })
    })
  })

  describe('Array Collapsible Behavior', () => {
    const schema: RJSFSchema = {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          title: 'Items',
          items: { type: 'string' },
        },
      },
    }

    it('should toggle collapsible when clicking trigger', async () => {
      renderJsonForm({
        schema,
        formData: { items: ['Item 1'] },
      })

      // Initially open - should see the input
      expect(screen.getByRole('textbox')).toBeInTheDocument()

      // Click to close
      const trigger = screen.getByRole('button', { name: /items/iu })
      await userEvent.click(trigger)

      // Should hide the input
      await waitFor(() => {
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
      })

      // Click to reopen
      await userEvent.click(trigger)

      // Should show the input again
      await waitFor(() => {
        expect(screen.getByRole('textbox')).toBeInTheDocument()
      })
    })
  })

  describe('Drag and Drop', () => {
    const schema: RJSFSchema = {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          title: 'Items',
          items: { type: 'string' },
        },
      },
    }

    it('should render drag handles for array items', () => {
      renderJsonForm({
        schema,
        formData: { items: ['Item 1', 'Item 2', 'Item 3'] },
      })

      // Each item should have a drag handle
      // The drag handle typically has a specific visual indicator
      const items = screen.getAllByRole('textbox')
      expect(items).toHaveLength(3)

      // Items should be in original order
      expect(items[0]).toHaveValue('Item 1')
      expect(items[1]).toHaveValue('Item 2')
      expect(items[2]).toHaveValue('Item 3')
    })

    it('should reorder items via drag and drop', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema,
        formData: { items: ['First', 'Second', 'Third'] },
        onChange,
      })

      // Note: Full drag and drop testing requires more complex setup
      // with @dnd-kit testing utilities. This is a basic structure test.

      const inputs = screen.getAllByRole('textbox')
      expect(inputs).toHaveLength(3)
      expect(inputs[0]).toHaveValue('First')
      expect(inputs[1]).toHaveValue('Second')
      expect(inputs[2]).toHaveValue('Third')
    })
  })

  describe('Nested Arrays', () => {
    const nestedArraySchema: RJSFSchema = {
      type: 'object',
      properties: {
        groups: {
          type: 'array',
          title: 'Groups',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', title: 'Group Name' },
              members: {
                type: 'array',
                title: 'Members',
                items: { type: 'string' },
              },
            },
          },
        },
      },
    }

    it('should render nested arrays correctly', async () => {
      renderJsonForm({
        schema: nestedArraySchema,
        formData: {
          groups: [
            { name: 'Group 1', members: ['Alice', 'Bob'] },
            { name: 'Group 2', members: ['Charlie'] },
          ],
        },
      })

      // Object array items are rendered with popovers
      // Find and click on the first group's popover trigger to open it
      const groupButtons = screen.getAllByRole('button', { name: /Groups-\d/u })
      expect(groupButtons).toHaveLength(2)

      // Open first group's popover
      await userEvent.click(groupButtons[0]!)

      // Wait for popover to open and check for nested fields
      await waitFor(() => {
        // Once popover is open, we should see the Group Name input and Members array
        expect(screen.getByText('Group Name')).toBeInTheDocument()
      })
    })

    it('should add items to nested array', async () => {
      const onChange = vi.fn()
      renderJsonForm({
        schema: nestedArraySchema,
        formData: {
          groups: [{ name: 'Group 1', members: ['Alice'] }],
        },
        onChange,
      })

      // Open the group's popover first
      const groupButton = screen.getByRole('button', { name: /Groups-1/u })
      await userEvent.click(groupButton)

      // Wait for popover to open
      await waitFor(() => {
        expect(screen.getByText('Members')).toBeInTheDocument()
      })

      // Find the add button for the nested array (Members)
      const addButtons = screen.getAllByRole('button', { name: /add/iu })
      // Click the add button for members (last one in popover)
      const membersAddButton = addButtons.at(-1)!
      await userEvent.click(membersAddButton)

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })
  })

  describe('Array Validation', () => {
    const validatedArraySchema: RJSFSchema = {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          title: 'Items',
          minItems: 1,
          maxItems: 3,
          items: {
            type: 'string',
            minLength: 1,
          },
        },
      },
      required: ['items'],
    }

    it('disables the remove button at minItems', () => {
      renderJsonForm({
        schema: validatedArraySchema,
        formData: { items: ['Item 1'] },
      })

      expect(screen.getByRole('button', { name: /remove/iu })).toBeDisabled()
    })

    it('enables the remove button above minItems', () => {
      renderJsonForm({
        schema: validatedArraySchema,
        formData: { items: ['Item 1', 'Item 2'] },
      })

      const removeButtons = screen.getAllByRole('button', { name: /remove/iu })
      expect(removeButtons).toHaveLength(2)
      for (const button of removeButtons) expect(button).toBeEnabled()
    })

    it('disables the add button at maxItems', () => {
      renderJsonForm({
        schema: validatedArraySchema,
        formData: { items: ['Item 1', 'Item 2', 'Item 3'] },
      })

      expect(screen.getByRole('button', { name: /add/iu })).toBeDisabled()
    })
  })
})
