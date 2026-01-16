import type {
  FormContextType,
  ObjectFieldTemplateProps,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils';
import { DeepNestedObject } from './deep-nested-object';
import { NestedObject } from './nested-object';
import { RootObject } from './root-object';
import { getDepth } from './utils';

/**
 * ObjectFieldTemplate that renders nested objects as collapsibles or popovers.
 * - Root object (depth 0): primitives in Panel, object fields in Collapsibles
 * - First-level nested objects (depth 1): rendered inside collapsibles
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
  const depth = getDepth(fieldPathId.$id);
  const schemaProperties = schema.properties || {};

  // Root level (depth 0): primitives in Panel, then objects in Collapsibles
  if (depth === 0) {
    const rootTitle = title || schema.title || 'Properties';

    return (
      <RootObject
        title={rootTitle}
        properties={properties}
        schemaProperties={schemaProperties}
        schema={schema}
        uiSchema={uiSchema}
        formData={formData}
        errorSchema={errorSchema}
        fieldPathId={fieldPathId}
        disabled={disabled}
        readonly={readonly}
        registry={registry}
        onAddClick={onAddClick}
      />
    );
  }

  // Depth 1 (inside collapsible): render fields directly
  if (depth === 1) {
    return (
      <NestedObject
        description={description}
        properties={properties}
        schema={schema}
        uiSchema={uiSchema}
        formData={formData}
        fieldPathId={fieldPathId}
        disabled={disabled}
        readonly={readonly}
        registry={registry}
        onAddClick={onAddClick}
      />
    );
  }

  // Depth 2+: render as popover with preview
  return (
    <DeepNestedObject
      title={title || 'Object'}
      description={description}
      properties={properties}
      schema={schema}
      uiSchema={uiSchema}
      formData={formData}
      errorSchema={errorSchema}
      fieldPathId={fieldPathId}
      disabled={disabled}
      readonly={readonly}
      required={required}
      registry={registry}
      onAddClick={onAddClick}
    />
  );
}
