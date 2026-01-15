import {
  buttonId,
  canExpand,
  descriptionId,
  ErrorSchema,
  FormContextType,
  getTemplate,
  getUiOptions,
  ObjectFieldTemplateProps,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'
import { Accordion as BaseAccordion } from '@base-ui/react/accordion'
import { AccordionItem } from '@/lib/components/ui/accordion/accordion'
import ObjectPreview from './object-preview'
import styles from './styles.module.css'
import Tooltip from '@/lib/components/ui/form/tooltip/tooltip'
import { AlertTriangle } from '@untitledui/icons/AlertTriangle'

/**
 * Calculates nesting depth from fieldPathId
 * root = 0, root_foo = 1, root_foo_bar = 2, etc.
 */
function getDepth(fieldPathId: string): number {
  if (fieldPathId === 'root') return 0
  return fieldPathId.split('_').length - 1
}

/**
 * Checks if an errorSchema has any errors (recursively)
 */
function hasErrors<T>(errorSchema: ErrorSchema<T> | undefined): boolean {
  if (!errorSchema) return false

  // Check for direct errors on this field
  if (
    errorSchema.__errors &&
    Array.isArray(errorSchema.__errors) &&
    errorSchema.__errors.length > 0
  ) {
    return true
  }

  // Check nested properties for errors
  for (const key of Object.keys(errorSchema)) {
    if (key === '__errors') continue
    const nested = errorSchema[key as keyof typeof errorSchema]
    if (
      nested &&
      typeof nested === 'object' &&
      hasErrors(nested as ErrorSchema<unknown>)
    ) {
      return true
    }
  }

  return false
}

/**
 * Gets the first error message from an errorSchema (recursively)
 */
function getFirstError<T>(
  errorSchema: ErrorSchema<T> | undefined,
): string | undefined {
  if (!errorSchema) return undefined

  // Check for direct errors on this field
  if (
    errorSchema.__errors &&
    Array.isArray(errorSchema.__errors) &&
    errorSchema.__errors.length > 0
  ) {
    return errorSchema.__errors[0]
  }

  // Check nested properties for errors
  for (const key of Object.keys(errorSchema)) {
    if (key === '__errors') continue
    const nested = errorSchema[key as keyof typeof errorSchema]
    if (nested && typeof nested === 'object') {
      const nestedError = getFirstError(nested as ErrorSchema<unknown>)
      if (nestedError) return nestedError
    }
  }

  return undefined
}

const tooltipTriggerProps = { render: <span /> }

/**
 * ObjectFieldTemplate that renders nested objects as accordions or popovers.
 * - Root object (depth 0): renders primitive fields directly, object fields in accordions
 * - First-level nested objects (depth 1): rendered inside accordions
 * - Deeper nesting (depth 2+): rendered as popover with preview
 */
export default function ObjectFieldTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  description,
  title,
  properties,
  required,
  uiSchema,
  fieldPathId,
  schema,
  formData,
  errorSchema,
  onAddClick,
  disabled,
  readonly,
  registry,
}: ObjectFieldTemplateProps<T, S, F>) {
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

  const depth = getDepth(fieldPathId.$id)
  const schemaProperties = schema.properties || {}

  // Separate object properties from primitive properties based on schema
  const objectProperties = properties.filter((prop) => {
    const propSchema = schemaProperties[prop.name]
    return (
      propSchema &&
      typeof propSchema === 'object' &&
      propSchema.type === 'object'
    )
  })

  const primitiveProperties = properties.filter((prop) => {
    const propSchema = schemaProperties[prop.name]
    return (
      !propSchema ||
      typeof propSchema !== 'object' ||
      propSchema.type !== 'object'
    )
  })

  // Root level (depth 0): primitives first, then objects in accordions
  if (depth === 0) {
    return (
      <div className={styles.root}>
        {primitiveProperties.length > 0 && (
          <div className={styles.fields}>
            {primitiveProperties.map((prop, index) => (
              <div
                key={index}
                className={prop.hidden ? styles.hidden : styles.field}
              >
                {prop.content}
              </div>
            ))}
          </div>
        )}

        {objectProperties.length > 0 && (
          <BaseAccordion.Root
            defaultValue={objectProperties.map((prop) => prop.name)}
            className={styles.accordionRoot}
          >
            {objectProperties.map((prop) => {
              const propSchema = schemaProperties[prop.name] as RJSFSchema
              const propTitle =
                typeof propSchema === 'object' && propSchema.title
                  ? propSchema.title
                  : prop.name
              const propErrorSchema = (
                errorSchema as Record<string, ErrorSchema<unknown>> | undefined
              )?.[prop.name]
              const propHasErrors = hasErrors(propErrorSchema)
              const errorMessage = getFirstError(propErrorSchema)

              return (
                <AccordionItem
                  key={prop.name}
                  value={prop.name}
                  title={
                    <>
                      <span className={styles.accordionTitle}>{propTitle}</span>
                      {propHasErrors && errorMessage && (
                        <Tooltip
                          triggerProps={tooltipTriggerProps}
                          trigger={
                            <AlertTriangle className={styles.accordionErrorIcon} />
                          }
                        >
                          {errorMessage}
                        </Tooltip>
                      )}
                    </>
                  }
                >
                  {prop.content}
                </AccordionItem>
              )
            })}
          </BaseAccordion.Root>
        )}

        {canExpand<T, S, F>(schema, uiSchema, formData) && (
          <div className={styles.addButtonWrapper}>
            <AddButton
              id={buttonId(fieldPathId, 'add')}
              className="object-property-expand"
              onClick={onAddClick(schema)}
              disabled={disabled || readonly}
              uiSchema={uiSchema}
              registry={registry}
            />
          </div>
        )}
      </div>
    )
  }

  // Depth 1 (inside accordion): render fields directly
  if (depth === 1) {
    return (
      <div className={styles.nested}>
        {description && (
          <DescriptionFieldTemplate
            id={descriptionId(fieldPathId)}
            description={description}
            schema={schema}
            uiSchema={uiSchema}
            registry={registry}
          />
        )}
        <div className={styles.fields}>
          {properties.map((prop, index) => (
            <div
              key={index}
              className={prop.hidden ? styles.hidden : styles.field}
            >
              {prop.content}
            </div>
          ))}
        </div>
        {canExpand<T, S, F>(schema, uiSchema, formData) && (
          <div className={styles.addButtonWrapper}>
            <AddButton
              id={buttonId(fieldPathId, 'add')}
              className="object-property-expand"
              onClick={onAddClick(schema)}
              disabled={disabled || readonly}
              uiSchema={uiSchema}
              registry={registry}
            />
          </div>
        )}
      </div>
    )
  }

  // Depth 2+: render as popover with preview using Field component
  const objectHasErrors = hasErrors(errorSchema)
  const errorMessage = getFirstError(errorSchema)

  return (
    <ObjectPreview
      title={title || 'Object'}
      description={description}
      formData={formData as Record<string, unknown> | undefined}
      required={required}
      hasErrors={objectHasErrors}
      errorMessage={errorMessage}
    >
      <div className={styles.nested}>
        <div className={styles.fields}>
          {properties.map((prop, index) => (
            <div
              key={index}
              className={prop.hidden ? styles.hidden : styles.field}
            >
              {prop.content}
            </div>
          ))}
        </div>
        {canExpand<T, S, F>(schema, uiSchema, formData) && (
          <div className={styles.addButtonWrapper}>
            <AddButton
              id={buttonId(fieldPathId, 'add')}
              className="object-property-expand"
              onClick={onAddClick(schema)}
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
