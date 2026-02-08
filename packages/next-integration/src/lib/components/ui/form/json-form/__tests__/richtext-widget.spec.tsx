import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { JsonForm } from '../json-form';
import { renderWithProviders } from './test-utils';

/**
 * Unit tests for RichTextField.
 *
 * Note: Most DOM-intensive tests are in the Storybook stories
 * (richtext-widget.stories.tsx) which run in a real browser environment.
 * These unit tests focus on basic rendering cases.
 */
describe('RichTextField', () => {
  it('renders in standalone mode when Y.js context is not provided', () => {
    const schema: RJSFSchema = {
      type: 'object',
      properties: {
        content: { type: 'object', additionalProperties: true },
      },
    };

    const uiSchema: UiSchema = {
      content: {
        'ui:field': 'RichTextField',
        'ui:title': 'Content',
      },
    };

    renderWithProviders(
      <JsonForm schema={schema} uiSchema={uiSchema} formData={{}} />,
    );

    // Field should render with its title in standalone mode
    expect(screen.getByText('Content')).toBeInTheDocument();
  });
});
