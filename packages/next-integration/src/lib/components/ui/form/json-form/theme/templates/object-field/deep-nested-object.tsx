import {
  buttonId,
  canExpand,
  type ErrorSchema,
  type FieldPathId,
  type FormContextType,
  type ObjectFieldTemplatePropertyType,
  type Registry,
  type RJSFSchema,
  type StrictRJSFSchema,
  type UiSchema,
} from '@rjsf/utils';
import { memo, type ReactElement } from 'react';
import ObjectPreview from './object-preview';
import { PropertyFields } from './property-fields';
import styles from './styles.module.css';
import { getFirstError, hasErrors } from './utils';

interface DeepNestedObjectProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> {
  title: string;
  description?: string | ReactElement;
  properties: ObjectFieldTemplatePropertyType[];
  schema: S;
  uiSchema?: UiSchema<T, S, F>;
  formData?: T;
  errorSchema?: ErrorSchema<T>;
  fieldPathId: FieldPathId;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  registry: Registry<T, S, F>;
  onAddClick: (schema: S) => () => void;
}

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
  onAddClick,
}: DeepNestedObjectProps<T, S, F>) {
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates;

  const objectHasErrors = hasErrors(errorSchema);
  const errorMessage = getFirstError(errorSchema);
  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData);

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
        <PropertyFields properties={properties} />
        {showAddButton && (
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
  );
}

export const DeepNestedObject = memo(
  DeepNestedObjectComponent,
) as typeof DeepNestedObjectComponent;
