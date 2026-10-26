import {
  type FieldPathId,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type UiSchema,
  getUiOptions,
  isCustomWidget,
} from '@rjsf/utils'

/** Nesting depth of a field: the root object is 0, its properties 1, and so on. */
export function getDepth(fieldPathId: FieldPathId) {
  return fieldPathId.path.length
}

/** The field's data path as a dotted string, e.g. `items.0.title`. */
export function fieldPathOf(fieldPathId: FieldPathId) {
  return fieldPathId.path.join('.')
}

type PropertyKind = 'primitive' | 'collapsible' | 'framed'

/** An object with free-form keys, e.g. from `field.record`. */
export const takesEntries = (schema: StrictRJSFSchema | null | undefined) =>
  schema?.type === 'object' && !!schema.additionalProperties

/** A top-level object drawing its own collapsible, so its header can hold the button adding an entry. */
export function framesItself<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(schema: S, uiSchema?: UiSchema<T, S, F>) {
  const { plain } = getUiOptions<T, S, F>(uiSchema)
  return takesEntries(schema) && !plain
}

export function classifyProperty<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(propSchema: unknown, uiSchema?: UiSchema<T, S, F>): PropertyKind {
  const { field, plain } = getUiOptions<T, S, F>(uiSchema)
  if (field === 'ExternalField') return 'collapsible'
  if (field !== undefined || isCustomWidget(uiSchema)) return 'primitive'
  const schema =
    propSchema && typeof propSchema === 'object'
      ? (propSchema as RJSFSchema)
      : null
  if (schema?.type === 'object') {
    if (plain) return 'primitive'
    return takesEntries(schema) ? 'framed' : 'collapsible'
  }
  return schema?.type === 'array' && !schema.uniqueItems
    ? 'framed'
    : 'primitive'
}
