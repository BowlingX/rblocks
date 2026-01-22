import {
  buttonId,
  canExpand,
  type FormContextType,
  type ObjectFieldTemplatePropertyType,
  type RJSFSchema,
  type StrictRJSFSchema,
} from '@rjsf/utils';
import { type ComponentProps, memo, type ReactNode, useMemo } from 'react';
import Panel from '@/lib/components/ui/panel';
import { ErrorsPopoverTrigger } from '../error-list';
import { CollapsibleObject } from './collapsible-object';
import type ObjectFieldTemplate from './object-field';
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
 * Primitives are rendered in a Panel, object properties in Collapsibles.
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
  const { primitiveProperties, objectProperties } = useMemo(() => {
    const primitives: ObjectFieldTemplatePropertyType[] = [];
    const objects: ObjectFieldTemplatePropertyType[] = [];

    for (const prop of properties) {
      const propSchema = schemaProperties[prop.name];
      if (
        propSchema &&
        typeof propSchema === 'object' &&
        (propSchema as RJSFSchema).type === 'object'
      ) {
        objects.push(prop);
      } else {
        primitives.push(prop);
      }
    }

    return { primitiveProperties: primitives, objectProperties: objects };
  }, [properties, schemaProperties]);

  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData);

  return (
    <div className={styles.root}>
      {primitiveProperties.length > 0 && (
        <Panel>
          <Panel.Header
            title={title}
            suffix={<ErrorsPopoverTrigger registry={registry} />}
          />
          <Panel.Body>
            <PropertyFields properties={primitiveProperties} />
          </Panel.Body>
        </Panel>
      )}

      {objectProperties.length > 0 && (
        <div className={styles.collapsibleList}>
          {objectProperties.map((prop) => {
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
        </div>
      )}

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
  );
}

export const RootObject = memo(
  RootObjectComponent,
) as typeof RootObjectComponent;
