import {
  type RJSFSchema,
  type StrictRJSFSchema,
  canExpand,
  getUiOptions,
} from '@rjsf/utils'

import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { HeaderActions } from '#ui/form/json-form/theme/templates/header-actions.jsx'

import { CollapsibleObject } from './collapsible-object.js'
import { type NestedObjectProps, NestedObject } from './nested-object.js'
import { AddEntryButton } from './object-entries.js'

/** A top-level record in its own collapsible, whose header holds the button adding an entry. */
export function RecordObject<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  title,
  ...objectProps
}: Omit<NestedObjectProps<T, S, F>, 'addable'> & { title: string }) {
  const { schema, uiSchema, formData, fieldPathId } = objectProps
  const { collapsed } = getUiOptions<T, S, F>(uiSchema)
  return (
    <CollapsibleObject
      title={title}
      fieldId={fieldPathId.$id}
      defaultOpen={!collapsed}
      suffix={
        <HeaderActions>
          {canExpand<T, S, F>(schema, uiSchema, formData) && (
            <AddEntryButton<T, S, F> {...objectProps} />
          )}
        </HeaderActions>
      }
    >
      <NestedObject<T, S, F> {...objectProps} addable={false} />
    </CollapsibleObject>
  )
}
