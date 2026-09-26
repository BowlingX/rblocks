import { type ReactElement, isValidElement, memo } from 'react'

import {
  type ArrayFieldItemTemplateProps,
  type FieldPathId,
  type RJSFSchema,
  type StrictRJSFSchema,
  getTemplate,
  getUiOptions,
} from '@rjsf/utils'
import { isEqual } from 'es-toolkit/compat'

import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

import { stringifyPreview } from '../object-field/stringify-preview.js'
import { LazyArrayItem } from './lazy-array-item.js'
import { useLazyArrayItem } from './lazy-item-context.js'
import { useArrayOrderable } from './orderable-context.js'
import { SortableItem } from './sortable-item.js'

interface ChildFieldProps {
  schema?: RJSFSchema
  fieldPathId?: FieldPathId
  formData?: unknown
  title?: string
  uiSchema?: { 'ui:field'?: string }
}

function getChildProps(children: unknown) {
  if (!isValidElement(children)) return null
  return (children as ReactElement<ChildFieldProps>).props
}

function shouldLazyMount(childProps: ChildFieldProps | null) {
  if (!childProps) return false
  if (childProps.schema?.type !== 'object') return false
  if (childProps.uiSchema?.['ui:field']) return false
  return true
}

function itemPreview(
  childProps: ChildFieldProps | null,
  previewField: unknown,
) {
  return stringifyPreview(childProps?.formData, {
    schema: childProps?.schema,
    uiSchema: childProps?.uiSchema,
    previewField,
  })
}

function ArrayFieldItemTemplateImpl<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: ArrayFieldItemTemplateProps<T, S, F>) {
  const {
    children,
    buttonsProps,
    itemKey,
    uiSchema,
    parentUiSchema,
    registry,
  } = props
  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const { previewField } = getUiOptions<T, S, F>(parentUiSchema)
  const ArrayFieldItemButtonsTemplate = getTemplate<
    'ArrayFieldItemButtonsTemplate',
    T,
    S,
    F
  >('ArrayFieldItemButtonsTemplate', registry, uiOptions)

  const lazyMount = useLazyArrayItem()
  const orderable = useArrayOrderable()
  const childProps = getChildProps(children)
  const useLazy = lazyMount && shouldLazyMount(childProps)

  return (
    <SortableItem
      id={itemKey}
      orderable={orderable}
      // oxlint-disable-next-line react/static-components -- stable RJSF registry template
      actions={<ArrayFieldItemButtonsTemplate {...buttonsProps} />}
    >
      {useLazy ? (
        <LazyArrayItem
          fieldId={childProps?.fieldPathId?.$id ?? itemKey}
          title={childProps?.title}
          description={childProps?.schema?.description}
          preview={itemPreview(childProps, previewField)}
        >
          {children}
        </LazyArrayItem>
      ) : (
        children
      )}
    </SortableItem>
  )
}

function getChildFormData(children: unknown) {
  return getChildProps(children)?.formData
}

const TOP_LEVEL_KEYS = [
  'itemKey',
  'index',
  'totalItems',
  'disabled',
  'readonly',
  'hasToolbar',
  'parentUiSchema',
] as const satisfies readonly (keyof ArrayFieldItemTemplateProps)[]

const BUTTON_KEYS = [
  'canAdd',
  'hasCopy',
  'hasMoveUp',
  'hasMoveDown',
  'hasRemove',
] as const

function shallowEqualKeys<T extends object>(
  a: T,
  b: T,
  keys: readonly (keyof T)[],
) {
  for (const key of keys) {
    if (a[key] !== b[key]) return false
  }
  return true
}

function arePropsEqual<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(
  prev: ArrayFieldItemTemplateProps<T, S, F>,
  next: ArrayFieldItemTemplateProps<T, S, F>,
) {
  if (!shallowEqualKeys(prev, next, TOP_LEVEL_KEYS)) return false
  if (!shallowEqualKeys(prev.buttonsProps, next.buttonsProps, BUTTON_KEYS))
    return false
  return isEqual(
    getChildFormData(prev.children),
    getChildFormData(next.children),
  )
}

/** The `ArrayFieldItemTemplate` component is the template used to render an items of an array.
 *
 * @param props - The `ArrayFieldItemTemplateProps` props for the component
 */
export const ArrayFieldItemTemplate = memo(
  ArrayFieldItemTemplateImpl,
  arePropsEqual,
) as typeof ArrayFieldItemTemplateImpl
