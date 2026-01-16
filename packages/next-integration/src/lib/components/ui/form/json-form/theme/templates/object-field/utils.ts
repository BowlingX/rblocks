import type { ErrorSchema } from '@rjsf/utils';

/**
 * Calculates nesting depth from fieldPathId
 * root = 0, root_foo = 1, root_foo_bar = 2, etc.
 */
export function getDepth(fieldPathId: string): number {
  if (fieldPathId === 'root') return 0;
  return fieldPathId.split('_').length - 1;
}

/**
 * Checks if an errorSchema has any errors (recursively)
 */
export function hasErrors<T>(errorSchema: ErrorSchema<T> | undefined): boolean {
  if (!errorSchema) return false;

  // Check for direct errors on this field
  if (
    errorSchema.__errors &&
    Array.isArray(errorSchema.__errors) &&
    errorSchema.__errors.length > 0
  ) {
    return true;
  }

  // Check nested properties for errors
  for (const key of Object.keys(errorSchema)) {
    if (key === '__errors') continue;
    const nested = errorSchema[key as keyof typeof errorSchema];
    if (
      nested &&
      typeof nested === 'object' &&
      hasErrors(nested as ErrorSchema<unknown>)
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Gets the first error message from an errorSchema (recursively)
 */
export function getFirstError<T>(
  errorSchema: ErrorSchema<T> | undefined,
): string | undefined {
  if (!errorSchema) return undefined;

  // Check for direct errors on this field
  if (
    errorSchema.__errors &&
    Array.isArray(errorSchema.__errors) &&
    errorSchema.__errors.length > 0
  ) {
    return errorSchema.__errors[0];
  }

  // Check nested properties for errors
  for (const key of Object.keys(errorSchema)) {
    if (key === '__errors') continue;
    const nested = errorSchema[key as keyof typeof errorSchema];
    if (nested && typeof nested === 'object') {
      const nestedError = getFirstError(nested as ErrorSchema<unknown>);
      if (nestedError) return nestedError;
    }
  }

  return undefined;
}
