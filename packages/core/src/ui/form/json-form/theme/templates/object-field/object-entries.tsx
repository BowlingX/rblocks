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

type ObjectEntriesProps<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
> = Pick<
  ObjectFieldTemplateProps<T, S, F>,
  | 'properties'
  | 'schema'
  | 'uiSchema'
  | 'formData'
  | 'fieldPathId'
  | 'disabled'
  | 'readonly'
  | 'registry'
  | 'onAddProperty'
>

/** An object's fields, or the hint of a record without entries, followed by the button adding an entry. */
export function ObjectEntries<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  properties,
  schema,
  uiSchema,
  formData,
  fieldPathId,
  disabled,
  readonly,
  registry,
  onAddProperty,
}: ObjectEntriesProps<T, S, F>) {
  const { AddButton } = registry.templates.ButtonTemplates
  return (
    <>
      {properties.length === 0 && schema.additionalProperties ? (
        <NoItems />
      ) : (
        <PropertyFields properties={properties} />
      )}
      {canExpand<T, S, F>(schema, uiSchema, formData) && (
        <div className={styles['addButtonWrapper']}>
          <AddButton
            id={buttonId(fieldPathId, 'add')}
            className="object-property-expand"
            onClick={onAddProperty}
            disabled={disabled || readonly}
            uiSchema={uiSchema}
            registry={registry}
          />
        </div>
      )}
    </>
  )
}
