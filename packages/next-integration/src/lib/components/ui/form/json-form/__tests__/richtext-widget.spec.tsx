import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import JsonForm from '../json-form';

/**
 * Unit tests for RichTextWidget.
 *
 * Note: Most DOM-intensive tests are in the Storybook stories
 * (richtext-widget.stories.tsx) which run in a real browser environment.
 * These unit tests focus on basic rendering and error cases.
 */
describe('RichTextWidget', () => {
  it('shows error message when Y.js context is not provided', () => {
    const schema: RJSFSchema = {
      type: 'object',
      properties: {
        content: { type: 'string' },
      },
    };

    const uiSchema: UiSchema = {
      content: {
        'ui:widget': 'RichTextWidget',
      },
    };

    render(<JsonForm schema={schema} uiSchema={uiSchema} formData={{}} />);

    expect(
      screen.getByText(/RichText field requires Y\.js context/),
    ).toBeInTheDocument();
  });
});
