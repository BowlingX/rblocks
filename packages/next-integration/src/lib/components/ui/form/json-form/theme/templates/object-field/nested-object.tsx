import {
  buttonId,
  canExpand,
  descriptionId,
  type FieldPathId,
  type FormContextType,
  getTemplate,
  getUiOptions,
  type ObjectFieldTemplatePropertyType,
  type Registry,
  type RJSFSchema,
  type StrictRJSFSchema,
  type UiSchema,
} from '@rjsf/utils';
import { memo, type ReactElement } from 'react';
import { PropertyFields } from './property-fields';
import styles from './styles.module.css';

interface NestedObjectProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> {
  description?: string | ReactElement;
  properties: ObjectFieldTemplatePropertyType[];
  schema: S;
  uiSchema?: UiSchema<T, S, F>;
  formData?: T;
  fieldPathId: FieldPathId;
  disabled?: boolean;
  readonly?: boolean;
  registry: Registry<T, S, F>;
  onAddClick: (schema: S) => () => void;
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
  onAddClick,
}: NestedObjectProps<T, S, F>) {
  const uiOptions = getUiOptions<T, S, F>(uiSchema);
  const DescriptionFieldTemplate = getTemplate<
    'DescriptionFieldTemplate',
    T,
    S,
    F
  >('DescriptionFieldTemplate', registry, uiOptions);

  const {
    ButtonTemplates: { AddButton },
  } = registry.templates;

  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData);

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
  );
}

export const NestedObject = memo(
  NestedObjectComponent,
) as typeof NestedObjectComponent;
