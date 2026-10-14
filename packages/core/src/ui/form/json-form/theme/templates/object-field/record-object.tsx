import {
  type RJSFSchema,
  type StrictRJSFSchema,
  getUiOptions,
} from '@rjsf/utils'

import { useFieldHeader } from '#ui/form/json-form/theme/field-header-context.jsx'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

import { CollapsibleObject } from './collapsible-object.js'
import { type NestedObjectProps, NestedObject } from './nested-object.js'
import { AddEntryButton } from './object-entries.js'
import styles from './styles.module.css'

/** A top-level record in its own collapsible, whose header holds the button adding an entry. */
export function RecordObject<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ title, ...objectProps }: NestedObjectProps<T, S, F> & { title: string }) {
  const { schema, uiSchema, fieldPathId } = objectProps
  const { collapsed } = getUiOptions<T, S, F>(uiSchema)
  const { suffix } = useFieldHeader()
  return (
    <CollapsibleObject
      name={String(fieldPathId.path.at(-1))}
      propSchema={schema}
      fieldId={fieldPathId.$id}
      uiTitle={title}
      defaultOpen={!collapsed}
      suffix={
        <div className={styles['headerActions']}>
          <AddEntryButton<T, S, F> {...objectProps} />
          {suffix}
        </div>
      }
    >
      <NestedObject<T, S, F> {...objectProps} addable={false} />
    </CollapsibleObject>
  )
}
