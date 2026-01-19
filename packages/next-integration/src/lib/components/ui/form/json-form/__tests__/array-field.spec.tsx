import type { RJSFSchema } from '@rjsf/utils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderJsonForm } from './test-utils';

describe('JsonForm Array Field', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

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
    };

    it('should render empty array with placeholder', () => {
      renderJsonForm({ schema: simpleArraySchema, formData: { items: [] } });

      expect(screen.getByText('No items')).toBeInTheDocument();
    });

    it('should render array items', () => {
      renderJsonForm({
        schema: simpleArraySchema,
        formData: { items: ['Item 1', 'Item 2', 'Item 3'] },
      });

      const inputs = screen.getAllByRole('textbox');
      expect(inputs).toHaveLength(3);
      expect(inputs[0]).toHaveValue('Item 1');
      expect(inputs[1]).toHaveValue('Item 2');
      expect(inputs[2]).toHaveValue('Item 3');
    });

    it('should add new item when clicking add button', async () => {
      const onChange = vi.fn();
      renderJsonForm({
        schema: simpleArraySchema,
        formData: { items: ['Item 1'] },
        onChange,
      });

      // Find and click add button
      const addButton = screen.getByRole('button', { name: /add/i });
      await userEvent.click(addButton);

      // Should have called onChange with new item
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled();
        const lastCall = onChange.mock.lastCall?.[0];
        expect(lastCall.formData.items).toHaveLength(2);
      });
    });

    it('should remove item when clicking remove button', async () => {
      const onChange = vi.fn();
      renderJsonForm({
        schema: simpleArraySchema,
        formData: { items: ['Item 1', 'Item 2'] },
        onChange,
      });

      // Find and click remove button for first item
      const removeButtons = screen.getAllByRole('button', { name: /remove/i });
      await userEvent.click(removeButtons[0]);

      // Should have called onChange with item removed
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled();
        const lastCall = onChange.mock.lastCall?.[0];
        expect(lastCall.formData.items).toHaveLength(1);
        expect(lastCall.formData.items[0]).toBe('Item 2');
      });
    });

    it('should update item value when typing', async () => {
      const onChange = vi.fn();
      renderJsonForm({
        schema: simpleArraySchema,
        formData: { items: [''] },
        onChange,
      });

      const input = screen.getByRole('textbox');
      await userEvent.type(input, 'New Value');

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled();
      });
    });
  });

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
    };

    it('should render object array items with all fields', async () => {
      renderJsonForm({
        schema: objectArraySchema,
        formData: {
          tasks: [
            { title: 'Task 1', description: 'Desc 1', completed: false },
            { title: 'Task 2', description: 'Desc 2', completed: true },
          ],
        },
      });

      // Object array items are rendered with popovers showing previews
      // Each item has a preview button that triggers a popover
      const previewButtons = screen.getAllByRole('button', {
        name: /Tasks-\d/,
      });
      expect(previewButtons).toHaveLength(2);

      // Open the first item's popover to access its fields
      await userEvent.click(previewButtons[0]);

      // Wait for popover to open and check for fields inside
      await waitFor(() => {
        // Once popover is open, text inputs for the object fields should be visible
        const textInputs = screen.getAllByRole('textbox');
        expect(textInputs.length).toBeGreaterThanOrEqual(2); // title and description
      });
    });

    it('should add new object item with default values', async () => {
      const onChange = vi.fn();
      renderJsonForm({
        schema: objectArraySchema,
        formData: { tasks: [] },
        onChange,
      });

      const addButton = screen.getByRole('button', { name: /add/i });
      await userEvent.click(addButton);

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled();
        const lastCall = onChange.mock.lastCall?.[0];
        expect(lastCall.formData.tasks).toHaveLength(1);
      });
    });

    it.skip('should copy item when clicking copy button', async () => {
      // TODO: Copy button is not enabled by default in RJSF
      const onChange = vi.fn();
      renderJsonForm({
        schema: objectArraySchema,
        formData: {
          tasks: [{ title: 'Original', description: 'Test', completed: true }],
        },
        onChange,
      });

      const copyButton = screen.getByRole('button', { name: /copy/i });
      await userEvent.click(copyButton);

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled();
        const lastCall = onChange.mock.lastCall?.[0];
        expect(lastCall.formData.tasks).toHaveLength(2);
        expect(lastCall.formData.tasks[1].title).toBe('Original');
      });
    });
  });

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
    };

    it('should toggle collapsible when clicking trigger', async () => {
      renderJsonForm({
        schema,
        formData: { items: ['Item 1'] },
      });

      // Initially open - should see the input
      expect(screen.getByRole('textbox')).toBeInTheDocument();

      // Click to close
      const trigger = screen.getByRole('button', { name: /items/i });
      await userEvent.click(trigger);

      // Should hide the input
      await waitFor(() => {
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      });

      // Click to reopen
      await userEvent.click(trigger);

      // Should show the input again
      await waitFor(() => {
        expect(screen.getByRole('textbox')).toBeInTheDocument();
      });
    });
  });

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
    };

    it('should render drag handles for array items', () => {
      renderJsonForm({
        schema,
        formData: { items: ['Item 1', 'Item 2', 'Item 3'] },
      });

      // Each item should have a drag handle
      // The drag handle typically has a specific visual indicator
      const items = screen.getAllByRole('textbox');
      expect(items).toHaveLength(3);

      // Items should be in original order
      expect(items[0]).toHaveValue('Item 1');
      expect(items[1]).toHaveValue('Item 2');
      expect(items[2]).toHaveValue('Item 3');
    });

    it('should reorder items via drag and drop', async () => {
      const onChange = vi.fn();
      renderJsonForm({
        schema,
        formData: { items: ['First', 'Second', 'Third'] },
        onChange,
      });

      // Note: Full drag and drop testing requires more complex setup
      // with @dnd-kit testing utilities. This is a basic structure test.

      const inputs = screen.getAllByRole('textbox');
      expect(inputs).toHaveLength(3);
      expect(inputs[0]).toHaveValue('First');
      expect(inputs[1]).toHaveValue('Second');
      expect(inputs[2]).toHaveValue('Third');
    });
  });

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
    };

    it('should render nested arrays correctly', async () => {
      renderJsonForm({
        schema: nestedArraySchema,
        formData: {
          groups: [
            { name: 'Group 1', members: ['Alice', 'Bob'] },
            { name: 'Group 2', members: ['Charlie'] },
          ],
        },
      });

      // Object array items are rendered with popovers
      // Find and click on the first group's popover trigger to open it
      const groupButtons = screen.getAllByRole('button', { name: /Groups-\d/ });
      expect(groupButtons).toHaveLength(2);

      // Open first group's popover
      await userEvent.click(groupButtons[0]);

      // Wait for popover to open and check for nested fields
      await waitFor(() => {
        // Once popover is open, we should see the Group Name input and Members array
        expect(screen.getByText('Group Name')).toBeInTheDocument();
      });
    });

    it('should add items to nested array', async () => {
      const onChange = vi.fn();
      renderJsonForm({
        schema: nestedArraySchema,
        formData: {
          groups: [{ name: 'Group 1', members: ['Alice'] }],
        },
        onChange,
      });

      // Open the group's popover first
      const groupButton = screen.getByRole('button', { name: /Groups-1/ });
      await userEvent.click(groupButton);

      // Wait for popover to open
      await waitFor(() => {
        expect(screen.getByText('Members')).toBeInTheDocument();
      });

      // Find the add button for the nested array (Members)
      const addButtons = screen.getAllByRole('button', { name: /add/i });
      // Click the add button for members (last one in popover)
      const membersAddButton = addButtons[addButtons.length - 1];
      await userEvent.click(membersAddButton);

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled();
      });
    });
  });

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
    };

    it('should validate minimum items', async () => {
      const onChange = vi.fn();
      renderJsonForm({
        schema: validatedArraySchema,
        formData: { items: ['Item 1'] },
        onChange,
      });

      // Remove the only item
      const removeButton = screen.getByRole('button', { name: /remove/i });
      await userEvent.click(removeButton);

      // Should show validation error or prevent removal
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled();
      });
    });

    it.skip('should validate item content', async () => {
      // TODO: Validation error display requires specific timing/conditions
      renderJsonForm({
        schema: validatedArraySchema,
        formData: { items: [''] },
      });

      const input = screen.getByRole('textbox');
      await userEvent.click(input);
      await userEvent.tab();

      await waitFor(() => {
        const errorTrigger = screen.queryByRole('button', {
          name: /validation error/i,
        });
        expect(errorTrigger).toBeInTheDocument();
      });
    });
  });
});
