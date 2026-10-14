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

import { useFieldHeader } from '#ui/form/json-form/theme/field-header-context.jsx'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

import type { ObjectFieldTemplate } from './object-field.js'

import { ObjectPreview } from './object-preview.js'
import { PropertyFields } from './property-fields.js'
import styles from './styles.module.css'

type DeepNestedObjectProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> = Pick<
  ComponentProps<typeof ObjectFieldTemplate<T, S, F>>,
  | 'title'
  | 'uiSchema'
  | 'schema'
  | 'formData'
  | 'fieldPathId'
  | 'disabled'
  | 'readonly'
  | 'registry'
  | 'onAddProperty'
  | 'properties'
  | 'description'
  | 'required'
>

/**
 * Component for rendering deeply nested objects (depth 2+).
 * Renders as a popover with a preview input.
 */
function DeepNestedObjectComponent<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  title,
  description,
  properties,
  schema,
  uiSchema,
  formData,
  fieldPathId,
  disabled,
  readonly,
  required,
  registry,
  onAddProperty,
}: DeepNestedObjectProps<T, S, F>) {
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates

  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData)
  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const DescriptionFieldTemplate = getTemplate<
    'DescriptionFieldTemplate',
    T,
    S,
    F
  >('DescriptionFieldTemplate', registry, uiOptions)

  const fieldId = fieldPathId.$id
  const { suffix } = useFieldHeader()

  return (
    <ObjectPreview
      title={title}
      description={
        description && (
          // oxlint-disable-next-line react/static-components -- stable RJSF registry template
          <DescriptionFieldTemplate
            id={descriptionId(fieldPathId)}
            description={description}
            schema={schema}
            uiSchema={uiSchema}
            registry={registry}
          />
        )
      }
      formData={formData}
      required={required}
      fieldId={fieldId}
      schema={schema}
      uiSchema={uiSchema}
      suffix={suffix}
    >
      <div className={styles['nested']}>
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
    </ObjectPreview>
  )
}

export const DeepNestedObject = memo(
  DeepNestedObjectComponent,
) as typeof DeepNestedObjectComponent
