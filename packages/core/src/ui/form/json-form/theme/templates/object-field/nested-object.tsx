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

import type { ObjectDescriptionVariant } from '#schema/types.js'

import { Alert } from '#ui/alert'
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

const DESCRIPTION_VARIANTS = {
  info: true,
  warning: true,
} satisfies Record<ObjectDescriptionVariant, true>

function isDescriptionVariant(
  value: unknown,
): value is ObjectDescriptionVariant {
  return typeof value === 'string' && Object.hasOwn(DESCRIPTION_VARIANTS, value)
}

type ObjectDescriptionProps<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
> = Pick<
  NestedObjectProps<T, S, F>,
  'schema' | 'uiSchema' | 'fieldPathId' | 'registry'
> & {
  description: NonNullable<NestedObjectProps<T, S, F>['description']>
}

/** A `descriptionVariant` banner spans the collapsible group; a plain object gets an inline alert. */
function ObjectDescription<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>({
  description,
  schema,
  uiSchema,
  fieldPathId,
  registry,
}: ObjectDescriptionProps<T, S, F>) {
  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const { descriptionVariant, plain } = uiOptions
  if (isDescriptionVariant(descriptionVariant)) {
    return (
      <Alert
        id={descriptionId(fieldPathId)}
        variant={descriptionVariant}
        layout={plain ? 'inline' : 'banner'}
        className={plain ? undefined : styles['descriptionBanner']}
      >
        {description}
      </Alert>
    )
  }
  const DescriptionFieldTemplate = getTemplate<
    'DescriptionFieldTemplate',
    T,
    S,
    F
  >('DescriptionFieldTemplate', registry, uiOptions)
  return (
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
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates

  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData)

  return (
    <div className={styles['nested']}>
      {description && (
        <ObjectDescription<T, S, F>
          description={description}
          schema={schema}
          uiSchema={uiSchema}
          fieldPathId={fieldPathId}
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
