import {
  buttonId,
  canExpand,
  type FormContextType,
  type ObjectFieldTemplatePropertyType,
  type RJSFSchema,
  type StrictRJSFSchema,
} from '@rjsf/utils';
import React, {
  type ComponentProps,
  memo,
  type ReactNode,
  useMemo,
  useRef,
} from 'react';
import { Panel } from '@/lib/components/ui/panel';
import { ErrorsPopoverTrigger } from '../error-list';
import { CollapsibleObject } from './collapsible-object';
import { FormPopover } from './form-popover';
import type { ObjectFieldTemplate } from './object-field';
import { PropertyFields } from './property-fields';
import styles from './styles.module.css';

interface RootObjectProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> extends Pick<
    ComponentProps<typeof ObjectFieldTemplate<T, S, F>>,
    | 'uiSchema'
    | 'schema'
    | 'formData'
    | 'fieldPathId'
    | 'disabled'
    | 'readonly'
    | 'registry'
    | 'onAddProperty'
    | 'properties'
  > {
  schemaProperties: Record<string, unknown>;
  title?: ReactNode;
}

/**
 * Component for rendering root-level objects (depth 0).
 * Primitives are rendered in a Panel, objects in Collapsibles, arrays directly
 * (since ArrayFieldTemplate already renders them as collapsibles).
 */
function RootObjectComponent<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  title,
  properties,
  schemaProperties,
  schema,
  uiSchema,
  formData,
  fieldPathId,
  disabled,
  readonly,
  registry,
  onAddProperty,
}: RootObjectProps<T, S, F>) {
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates;

  // Memoize property separation to avoid recalculation on every render
  // Separates into primitives (in Panel), objects (in Collapsibles), and arrays (rendered directly)
  // Properties with custom fields (ui:field) are treated as primitives since they handle their own rendering
  const { primitiveProperties, objectProperties, arrayProperties } =
    useMemo(() => {
      const primitives: ObjectFieldTemplatePropertyType[] = [];
      const objects: ObjectFieldTemplatePropertyType[] = [];
      const arrays: ObjectFieldTemplatePropertyType[] = [];

      for (const prop of properties) {
        const propSchema = schemaProperties[prop.name];
        const propUiSchema = uiSchema?.[prop.name];

        // Custom fields (ui:field) should be treated as primitives
        const hasCustomField =
          propUiSchema &&
          typeof propUiSchema === 'object' &&
          'ui:field' in propUiSchema;

        if (hasCustomField) {
          primitives.push(prop);
        } else if (propSchema && typeof propSchema === 'object') {
          const schemaType = (propSchema as RJSFSchema).type;
          if (schemaType === 'object') {
            objects.push(prop);
          } else if (schemaType === 'array') {
            arrays.push(prop);
          } else {
            primitives.push(prop);
          }
        } else {
          primitives.push(prop);
        }
      }

      return {
        primitiveProperties: primitives,
        objectProperties: objects,
        arrayProperties: arrays,
      };
    }, [properties, schemaProperties, uiSchema]);

  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData);
  const hasPrimitives = primitiveProperties.length > 0;
  const rootRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={rootRef} className={styles.root}>
      <FormPopover.Root formRef={rootRef}>
        <Panel>
          <Panel.Header
            title={title}
            suffix={<ErrorsPopoverTrigger registry={registry} />}
          />
          {hasPrimitives && (
            <Panel.Body>
              <PropertyFields properties={primitiveProperties} />
            </Panel.Body>
          )}
        </Panel>

        {objectProperties.length > 0 &&
          objectProperties.map((prop) => {
            const propSchema = schemaProperties[prop.name] as RJSFSchema;
            // Construct field ID from parent path and property name
            const propFieldId = `${fieldPathId.$id}_${prop.name}`;

            return (
              <CollapsibleObject
                key={prop.name}
                name={prop.name}
                propSchema={propSchema}
                fieldId={propFieldId}
              >
                {prop.content}
              </CollapsibleObject>
            );
          })}

        {/* Arrays are rendered directly since ArrayFieldTemplate already provides the collapsible */}
        {arrayProperties.length > 0 &&
          arrayProperties.map((prop) => (
            <React.Fragment key={prop.name}>{prop.content}</React.Fragment>
          ))}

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
      </FormPopover.Root>
    </div>
  );
}

export const RootObject = memo(
  RootObjectComponent,
) as typeof RootObjectComponent;
