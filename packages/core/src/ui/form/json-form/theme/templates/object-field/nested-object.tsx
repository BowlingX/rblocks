import { type ComponentProps, memo } from 'react'

import {
  type RJSFSchema,
  type StrictRJSFSchema,
  buttonId,
  canExpand,
  descriptionId,
  getTemplate,
  getUiOptions,
} from '@rjsf/utils'

import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

import type { ObjectFieldTemplate } from './object-field.js'

import { PropertyFields } from './property-fields.js'
import styles from './styles.module.css'

type NestedObjectProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> = Pick<
  ComponentProps<typeof ObjectFieldTemplate<T, S, F>>,
  | 'uiSchema'
  | 'schema'
  | 'formData'
  | 'errorSchema'
  | 'fieldPathId'
  | 'disabled'
  | 'readonly'
  | 'registry'
  | 'onAddProperty'
  | 'properties'
  | 'description'
>

/**
 * Component for rendering nested objects (depth 1).
 * Renders fields directly inside a collapsible container.
 */
function NestedObjectComponent<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  description,
  properties,
  schema,
  uiSchema,
  formData,
  fieldPathId,
  disabled,
  readonly,
  registry,
  onAddProperty,
}: NestedObjectProps<T, S, F>) {
  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const DescriptionFieldTemplate = getTemplate<
    'DescriptionFieldTemplate',
    T,
    S,
    F
  >('DescriptionFieldTemplate', registry, uiOptions)

  const {
    ButtonTemplates: { AddButton },
  } = registry.templates

  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData)

  return (
    <div className={styles['nested']}>
      {description && (
        <DescriptionFieldTemplate
          id={descriptionId(fieldPathId)}
          description={description}
          schema={schema}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
      <PropertyFields properties={properties} />
      {showAddButton && (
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
    </div>
  )
}

export const NestedObject = memo(
  NestedObjectComponent,
) as typeof NestedObjectComponent
