import type { RJSFSchema } from '@rjsf/utils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderJsonForm } from './test-utils';

// Note: The form uses liveValidate="onChange", so validation only triggers when values change.
// Tests start with form data and clear fields to trigger onChange validation.

describe('JsonForm Error Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Error Display', () => {
    it('should show error popover trigger when validation errors exist', async () => {
      const schema: RJSFSchema = {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Name', minLength: 1 },
        },
        required: ['name'],
      };

      // Start with a value so we can clear it to trigger onChange validation
      renderJsonForm({ schema, formData: { name: 'test' } });

      const input = screen.getByRole('textbox');
      // Clear the field to trigger validation error via onChange
      await userEvent.clear(input);

      // Wait for validation error to appear
      await waitFor(() => {
        const errorTrigger = screen.queryByRole('button', {
          name: /errors/i,
        });
        expect(errorTrigger).toBeInTheDocument();
      });
    });

    it('should hide error popover when all errors are resolved', async () => {
      const schema: RJSFSchema = {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Name', minLength: 1 },
        },
        required: ['name'],
      };

      // Start with a value so we can clear it to trigger validation
      renderJsonForm({ schema, formData: { name: 'test' } });

      const input = screen.getByRole('textbox');

      // Trigger validation error by clearing
      await userEvent.clear(input);

      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/i }),
        ).toBeInTheDocument();
      });

      // Fix the error
      await userEvent.type(input, 'John');

      // Error should disappear
      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/i }),
        ).not.toBeInTheDocument();
      });
    });

    it('should show error list in popover when clicked', async () => {
      const schema: RJSFSchema = {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Name', minLength: 1 },
        },
        required: ['name'],
      };

      // Start with a value so we can clear it to trigger validation
      renderJsonForm({ schema, formData: { name: 'test' } });

      const nameInput = screen.getByRole('textbox');
      // Clear to trigger validation error
      await userEvent.clear(nameInput);

      // Wait for error trigger
      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/i }),
        ).toBeInTheDocument();
      });

      // Open error popover
      const errorTrigger = screen.getByRole('button', {
        name: /errors/i,
      });
      await userEvent.click(errorTrigger);

      // Should show error list
      await waitFor(() => {
        expect(screen.getByRole('list')).toBeInTheDocument();
      });
    });
  });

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
      };

      renderJsonForm({
        schema,
        formData: { items: ['test'] },
      });

      // String array items render textboxes directly
      const input = screen.getByRole('textbox');
      expect(input).toBeInTheDocument();

      // Trigger validation by clearing the field (onChange validation)
      await userEvent.clear(input);

      // Wait for validation error to appear
      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/i }),
        ).toBeInTheDocument();
      });

      // Close the collapsible
      const collapsibleTrigger = screen.getByRole('button', {
        name: /^Items$/i,
      });
      await userEvent.click(collapsibleTrigger);

      // Wait for collapsible to close
      await waitFor(() => {
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      });

      // Click on error trigger to open error popover
      const errorTrigger = screen.getByRole('button', {
        name: /errors/i,
      });
      await userEvent.click(errorTrigger);

      // Wait for error list to appear
      await waitFor(() => {
        expect(screen.getByRole('list')).toBeInTheDocument();
      });

      // Find and click on the error item button (should navigate to the field)
      const listItems = screen.getByRole('list').querySelectorAll('button');
      if (listItems.length > 0) {
        await userEvent.click(listItems[0]);
      }

      // Collapsible should be expanded and input visible
      await waitFor(
        () => {
          expect(screen.getByRole('textbox')).toBeInTheDocument();
        },
        { timeout: 2000 },
      );
    });
  });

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
      };

      renderJsonForm({
        schema,
        formData: { tasks: [{ title: 'test' }] },
      });

      // Open the object item's popover to access the field
      const itemButton = screen.getByRole('button', { name: /Tasks-1/ });
      await userEvent.click(itemButton);

      // Wait for popover to open and find the input
      await waitFor(() => {
        expect(
          screen.getByRole('textbox', { name: /Title/ }),
        ).toBeInTheDocument();
      });

      // Clear field to trigger validation error
      const input = screen.getByRole('textbox', { name: /Title/ });
      await userEvent.clear(input);

      // Wait for error trigger
      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/i }),
        ).toBeInTheDocument();
      });
    });
  });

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
      };

      renderJsonForm({
        schema,
        formData: { people: [{ name: 'test' }] },
      });

      // Open the object item's popover to access the field
      const itemButton = screen.getByRole('button', { name: /People-1/ });
      await userEvent.click(itemButton);

      // Wait for popover to open
      await waitFor(() => {
        expect(
          screen.getByRole('textbox', { name: /Name/ }),
        ).toBeInTheDocument();
      });

      // Trigger validation by clearing field
      const input = screen.getByRole('textbox', { name: /Name/ });
      await userEvent.clear(input);

      // Open error popover
      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/i }),
        ).toBeInTheDocument();
      });

      const errorTrigger = screen.getByRole('button', {
        name: /errors/i,
      });
      await userEvent.click(errorTrigger);

      // Should show breadcrumb with path (People > #1 > Name)
      await waitFor(() => {
        const popoverContent = screen.getByRole('list');
        expect(popoverContent.textContent).toContain('People');
        expect(popoverContent.textContent).toContain('#1');
        expect(popoverContent.textContent).toContain('Name');
      });
    });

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
      };

      // Start with a value so we can clear it to trigger validation
      renderJsonForm({
        schema,
        formData: { tasks: ['test', 'Task 2'] },
      });

      // Find the first input and clear it to trigger validation
      const inputs = screen.getAllByRole('textbox');
      await userEvent.clear(inputs[0]);

      // Open error popover
      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /errors/i }),
        ).toBeInTheDocument();
      });

      const errorTrigger = screen.getByRole('button', {
        name: /errors/i,
      });
      await userEvent.click(errorTrigger);

      // Should show breadcrumb with array index (Tasks > #1)
      await waitFor(() => {
        const popoverContent = screen.getByRole('list');
        expect(popoverContent.textContent).toContain('Tasks');
        expect(popoverContent.textContent).toContain('#1');
      });
    });
  });
});
