import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import { cleanup, type RenderOptions, render } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { afterEach } from 'vitest';
import { ThemeProvider } from '@/lib/components/ui/theme';
import { JsonForm } from '../json-form';

// Cleanup after each test
afterEach(() => {
  cleanup();
});

interface JsonFormWrapperProps {
  children: ReactNode;
}

/**
 * Wrapper component that provides all necessary providers for testing.
 */
function JsonFormWrapper({ children }: JsonFormWrapperProps) {
  return <ThemeProvider>{children}</ThemeProvider>;
}

/**
 * Custom render function that wraps components with necessary providers.
 */
export function renderWithProviders(
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) {
  return render(ui, { wrapper: JsonFormWrapper, ...options });
}

interface RenderJsonFormOptions {
  schema: RJSFSchema;
  uiSchema?: UiSchema;
  formData?: unknown;
  onChange?: (data: { formData?: unknown; errors: unknown[] }) => void;
  onSubmit?: (data: { formData?: unknown }) => void;
  onError?: (errors: unknown[]) => void;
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
  );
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
};
