import {
  type FieldPathId,
  type RJSFSchema,
  type UiSchema,
  getUiOptions,
} from '@rjsf/utils'

/** Nesting depth of a field: the root object is 0, its properties 1, and so on. */
export function getDepth(fieldPathId: FieldPathId) {
  return fieldPathId.path.length
}

/** The field's data path as a dotted string, e.g. `items.0.title`. */
export function fieldPathOf(fieldPathId: FieldPathId) {
  return fieldPathId.path.join('.')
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
