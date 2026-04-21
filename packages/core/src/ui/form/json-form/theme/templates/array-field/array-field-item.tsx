import {
  type ArrayFieldItemTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  getTemplate,
  getUiOptions,
} from '@rjsf/utils'

import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

import { SortableItem } from './sortable-item.js'

/** The `ArrayFieldItemTemplate` component is the template used to render an items of an array.
 *
 * @param props - The `ArrayFieldItemTemplateProps` props for the component
 */
export function ArrayFieldItemTemplate<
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
