import { z } from 'zod/v4';
import type { ComponentSchemaInput } from '@/lib/schema/cms';
import type { SchemaRegistry } from '../document';
import type { ComponentRegistry } from '../renderer';

/**
 * Result of validating props against a component schema.
 */
export interface ValidationResult {
  valid: boolean;
  /** Formatted error message using Zod's prettifyError */
  errorMessage?: string;
}

/**
 * Validate props against a component's Zod schema.
 * Returns detailed error messages that can help the AI correct its input.
 */
export function validateProps<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
  componentType: string,
  props: Record<string, unknown>,
): ValidationResult {
  const entry = registry[componentType as keyof TRegistry];
  if (!entry) {
    return {
      valid: false,
      errorMessage: `Unknown component type: ${componentType}. Available types: ${Object.keys(registry).join(', ')}`,
    };
  }

  const schema = entry.schema as ComponentSchemaInput;
  const result = schema.props.safeParse(props);

  if (result.success) {
    return { valid: true };
  }

  // Use Zod's built-in prettifyError for readable error messages
  return {
    valid: false,
    errorMessage: z.prettifyError(result.error),
  };
}

/**
 * Get the JSON schema for a component type (for AI reference).
 */
export function getComponentJsonSchema<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
  componentType: string,
): object | null {
  const entry = registry[componentType as keyof TRegistry];
  if (!entry) return null;

  return z.toJSONSchema((entry.schema as ComponentSchemaInput).props);
}
