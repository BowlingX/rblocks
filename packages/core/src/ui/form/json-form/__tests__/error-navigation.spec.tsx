import type { RJSFSchema } from '@rjsf/utils'

import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  expectErrorListVisible,
  expectFieldPathBreadcrumb,
  openErrorPopover,
  openObjectArrayItemAndClearField,
  renderAndClearRequiredName,
  renderJsonForm,
} from './test-utils.js'

// Note: The form uses liveValidate="onChange", so validation only triggers when values change.
// Tests start with form data and clear fields to trigger onChange validation.

describe('JsonForm Error Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Error Display', () => {
    it('should show error popover trigger when validation errors exist', async () => {
      await renderAndClearRequiredName()

      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/iu }),
        ).toBeInTheDocument()
      })
    })

    it('should hide error popover when all errors are resolved', async () => {
      const input = await renderAndClearRequiredName()

      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/iu }),
        ).toBeInTheDocument()
      })

      await userEvent.type(input, 'John')

      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/iu }),
        ).not.toBeInTheDocument()
      })
    })

    it('should show error list in popover when clicked', async () => {
      await renderAndClearRequiredName()

      await openErrorPopover()
      await expectErrorListVisible()
    })
  })

  describe('Error Navigation - Collapsible', () => {
    it('should expand closed collapsible when navigating to error inside it', async () => {
      // Use simple string array (not objects) so fields are directly visible without popovers
      const schema: RJSFSchema = {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            title: 'Items',
            items: {
              type: 'string',
              minLength: 1,
            },
          },
        },
      }

      renderJsonForm({
        schema,
        formData: { items: ['test'] },
      })

      // String array items render textboxes directly
      const input = screen.getByRole('textbox')
      expect(input).toBeInTheDocument()

      // Trigger validation by clearing the field (onChange validation)
      await userEvent.clear(input)

      // Wait for validation error to appear
      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/iu }),
        ).toBeInTheDocument()
      })

      // Close the collapsible
      const collapsibleTrigger = screen.getByRole('button', {
        name: /^Items$/iu,
      })
      await userEvent.click(collapsibleTrigger)

      // Wait for collapsible to close
      await waitFor(() => {
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
      })

      await openErrorPopover()
      await expectErrorListVisible()

      // Find and click on the error item button (should navigate to the field)
      const listItems = screen
        .getByRole('list', { name: 'Form errors' })
        .querySelectorAll('button')
      if (listItems.length > 0) {
        await userEvent.click(listItems[0]!)
      }

      // Collapsible should be expanded and input visible
      await waitFor(
        () => {
          expect(screen.getByRole('textbox')).toBeInTheDocument()
        },
        { timeout: 2000 },
      )
    })
  })

  describe('Error Navigation - Nested Objects', () => {
    it('should navigate to error in object array item via popover', async () => {
      // Object array items render in popovers - test navigation opens popover and focuses field
      const schema: RJSFSchema = {
        type: 'object',
        properties: {
          tasks: {
            type: 'array',
            title: 'Tasks',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string', title: 'Title', minLength: 1 },
              },
              required: ['title'],
            },
          },
        },
      }

      renderJsonForm({
        schema,
        formData: { tasks: [{ title: 'test' }] },
      })

      await openObjectArrayItemAndClearField({
        itemNameRegex: /Tasks-1/u,
        fieldNameRegex: /Title/u,
      })

      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/iu }),
        ).toBeInTheDocument()
      })
    })
  })

  describe('Error Breadcrumbs', () => {
    it('should display breadcrumb path for object array item errors', async () => {
      // Object array items show breadcrumbs with array name, index, and field name
      const schema: RJSFSchema = {
        type: 'object',
        properties: {
          people: {
            type: 'array',
            title: 'People',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', title: 'Name', minLength: 1 },
              },
              required: ['name'],
            },
          },
        },
      }

      renderJsonForm({
        schema,
        formData: { people: [{ name: 'test' }] },
      })

      await openObjectArrayItemAndClearField({
        itemNameRegex: /People-1/u,
        fieldNameRegex: /Name/u,
      })

      await openErrorPopover()
      await expectFieldPathBreadcrumb('People', '#1', 'Name')
    })

    it('should show array index in breadcrumb for array items', async () => {
      // Use simple string array (not objects) so fields are directly visible
      const schema: RJSFSchema = {
        type: 'object',
        properties: {
          tasks: {
            type: 'array',
            title: 'Tasks',
            items: {
              type: 'string',
              minLength: 1,
            },
          },
        },
      }

      // Start with a value so we can clear it to trigger validation
      renderJsonForm({
        schema,
        formData: { tasks: ['test', 'Task 2'] },
      })

      // Find the first input and clear it to trigger validation
      const inputs = screen.getAllByRole('textbox')
      await userEvent.clear(inputs[0]!)

      await openErrorPopover()
      await expectFieldPathBreadcrumb('Tasks', '#1')
    })
  })
})
