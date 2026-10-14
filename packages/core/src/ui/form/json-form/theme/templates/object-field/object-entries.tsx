import {
  type ObjectFieldTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  buttonId,
  canExpand,
} from '@rjsf/utils'

import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { NoItems } from '#ui/form/json-form/theme/templates/no-items.jsx'

import { PropertyFields } from './property-fields.js'
import styles from './styles.module.css'
import { takesEntries } from './utils.js'

type EntryProps<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
> = Pick<
  ObjectFieldTemplateProps<T, S, F>,
  | 'schema'
  | 'uiSchema'
  | 'formData'
  | 'fieldPathId'
  | 'disabled'
  | 'readonly'
  | 'registry'
  | 'onAddProperty'
>

export function AddEntryButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  schema,
  uiSchema,
  formData,
  fieldPathId,
  disabled,
  readonly,
  registry,
  onAddProperty,
}: EntryProps<T, S, F>) {
  if (!canExpand<T, S, F>(schema, uiSchema, formData)) return null
  const { AddButton } = registry.templates.ButtonTemplates
  return (
    <AddButton
      id={buttonId(fieldPathId, 'add')}
      className="object-property-expand"
      onClick={onAddProperty}
      disabled={disabled || readonly}
      uiSchema={uiSchema}
      registry={registry}
    />
  )
}

/** An object's fields, or the hint of a record without entries, followed by the button adding an entry. */
export function ObjectEntries<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  properties,
  addable = true,
  ...entry
}: EntryProps<T, S, F> & {
  properties: ObjectFieldTemplateProps<T, S, F>['properties']
  /** False when the header holds the button adding an entry. */
  addable?: boolean
}) {
  return (
    <>
      {properties.length === 0 && takesEntries(entry.schema) ? (
        <NoItems />
      ) : (
        <PropertyFields properties={properties} />
      )}
      {addable &&
        canExpand<T, S, F>(entry.schema, entry.uiSchema, entry.formData) && (
          <div className={styles['addButtonWrapper']}>
            <AddEntryButton<T, S, F> {...entry} />
          </div>
        )}
    </>
  )
}
