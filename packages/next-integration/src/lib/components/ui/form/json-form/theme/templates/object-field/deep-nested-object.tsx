import {
  buttonId,
  canExpand,
  descriptionId,
  type FormContextType,
  getTemplate,
  getUiOptions,
  type RJSFSchema,
  type StrictRJSFSchema,
} from '@rjsf/utils';
import { type ComponentProps, memo } from 'react';
import type ObjectFieldTemplate from '@/lib/components/ui/form/json-form/theme/templates/object-field/object-field';
import ObjectPreview from './object-preview';
import { PropertyFields } from './property-fields';
import styles from './styles.module.css';
import { getFirstError, hasErrors } from './utils';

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
  | 'errorSchema'
  | 'fieldPathId'
  | 'disabled'
  | 'readonly'
  | 'registry'
  | 'onAddProperty'
  | 'properties'
  | 'description'
  | 'required'
>;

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
  errorSchema,
  fieldPathId,
  disabled,
  readonly,
  required,
  registry,
  onAddProperty,
}: DeepNestedObjectProps<T, S, F>) {
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates;

  const objectHasErrors = hasErrors(errorSchema);
  const errorMessage = getFirstError(errorSchema);
  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData);
  const uiOptions = getUiOptions<T, S, F>(uiSchema);
  const DescriptionFieldTemplate = getTemplate<
    'DescriptionFieldTemplate',
    T,
    S,
    F
  >('DescriptionFieldTemplate', registry, uiOptions);

  return (
    <ObjectPreview
      title={title}
      description={
        description && (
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
      hasErrors={objectHasErrors}
      errorMessage={errorMessage}
    >
      <div className={styles.nested}>
        <PropertyFields properties={properties} />
        {showAddButton && (
          <div className={styles.addButtonWrapper}>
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
  );
}

export const DeepNestedObject = memo(
  DeepNestedObjectComponent,
) as typeof DeepNestedObjectComponent;
