import { type RJSFSchema, type UiSchema, getUiOptions } from '@rjsf/utils'

/**
 * Calculates nesting depth from fieldPathId
 * root = 0, root_foo = 1, root_foo_bar = 2, etc.
 */
export function getDepth(fieldPathId: string) {
  if (fieldPathId === 'root') return 0
  return fieldPathId.split('_').length - 1
}

type PropertyKind = 'external' | 'primitive' | 'collapsible' | 'array'

export function classifyProperty(
  propSchema: unknown,
  uiSchema?: UiSchema,
): PropertyKind {
  const { field, widget, plain } = getUiOptions(uiSchema)
  if (field === 'ExternalField') return 'external'
  if (field !== undefined || widget === 'CustomControlWidget')
    return 'primitive'
  const schema =
    propSchema && typeof propSchema === 'object'
      ? (propSchema as RJSFSchema)
      : null
  if (schema?.type === 'object') return plain ? 'primitive' : 'collapsible'
  return schema?.type === 'array' && !schema.uniqueItems ? 'array' : 'primitive'
}
