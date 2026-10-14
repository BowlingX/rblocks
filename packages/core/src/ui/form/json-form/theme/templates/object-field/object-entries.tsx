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
  uiSchema,
  fieldPathId,
  disabled,
  readonly,
  registry,
  onAddProperty,
}: Omit<EntryProps<T, S, F>, 'schema' | 'formData'>) {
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

/** The button adding an entry below an object's fields; nothing once the object takes no more. */
export function InlineAddEntry<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: EntryProps<T, S, F>) {
  if (!canExpand<T, S, F>(props.schema, props.uiSchema, props.formData)) {
    return null
  }
  return (
    <div className={styles['addButtonWrapper']}>
      <AddEntryButton<T, S, F> {...props} />
    </div>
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
      {addable && <InlineAddEntry<T, S, F> {...entry} />}
    </>
  )
}
