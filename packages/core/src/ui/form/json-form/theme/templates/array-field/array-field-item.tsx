import { type ReactElement, memo } from 'react'

import {
  type ArrayFieldItemTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  getTemplate,
  getUiOptions,
} from '@rjsf/utils'
import { isEqual } from 'es-toolkit/compat'

import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

import { SortableItem } from './sortable-item.js'

function ArrayFieldItemTemplateImpl<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: ArrayFieldItemTemplateProps<T, S, F>) {
  const { children, buttonsProps, itemKey, uiSchema, registry, disabled } =
    props
  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const ArrayFieldItemButtonsTemplate = getTemplate<
    'ArrayFieldItemButtonsTemplate',
    T,
    S,
    F
  >('ArrayFieldItemButtonsTemplate', registry, uiOptions)

  return (
    <SortableItem
      id={itemKey}
      disabled={disabled}
      actions={<ArrayFieldItemButtonsTemplate {...buttonsProps} />}
    >
      {children}
    </SortableItem>
  )
}

function getChildFormData(children: unknown): unknown {
  if (!children || typeof children !== 'object') return undefined
  const props = (children as ReactElement<{ formData?: unknown }>).props
  return props?.formData
}

const TOP_LEVEL_KEYS = [
  'itemKey',
  'index',
  'totalItems',
  'disabled',
  'readonly',
  'hasToolbar',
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

// schema / uiSchema / registry are intentionally not compared — RJSF rebuilds
// those each render but they are structurally stable for an array's items.
// `children`'s formData is checked deeply because RJSF deep-clones the form
// state on every change, so its reference always differs even when nothing
// in this item actually changed.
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
