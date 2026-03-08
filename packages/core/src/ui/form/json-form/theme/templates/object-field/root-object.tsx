import {
  buttonId,
  canExpand,
  type FormContextType,
  type ObjectFieldTemplatePropertyType,
  type RJSFSchema,
  type StrictRJSFSchema,
} from '@rjsf/utils'
import React, {
  type ComponentProps,
  memo,
  type ReactNode,
  useMemo,
  useRef,
} from 'react'
import { Panel } from '#ui/panel'
import { FormPopover } from '#ui/popover'
import { ExternalFieldSuffix } from '../../fields/external-field-status'
import { NodeStaleIndicator } from '../../fields/node-stale-indicator'
import { ErrorsPopoverTrigger } from '../error-list'
import { CollapsibleObject } from './collapsible-object'
import type { ObjectFieldTemplate } from './object-field'
import { PropertyFields } from './property-fields'
import styles from './styles.module.css'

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
  schemaProperties: Record<string, unknown>
  title?: ReactNode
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
  } = registry.templates

  const {
    primitiveProperties,
    objectProperties,
    externalObjectProperties,
    arrayProperties,
  } = useMemo(() => {
    const primitives: ObjectFieldTemplatePropertyType[] = []
    const objects: ObjectFieldTemplatePropertyType[] = []
    const externalObjects: ObjectFieldTemplatePropertyType[] = []
    const arrays: ObjectFieldTemplatePropertyType[] = []

    for (const prop of properties) {
      const propSchema = schemaProperties[prop.name]
      const propUiSchema = uiSchema?.[prop.name]

      const isExternalField =
        propUiSchema &&
        typeof propUiSchema === 'object' &&
        propUiSchema['ui:field'] === 'ExternalField'

      const hasCustomWidget =
        propUiSchema &&
        typeof propUiSchema === 'object' &&
        propUiSchema['ui:widget'] === 'CustomControlWidget'

      const hasCustomField =
        !isExternalField &&
        propUiSchema &&
        typeof propUiSchema === 'object' &&
        'ui:field' in propUiSchema

      if (isExternalField) {
        externalObjects.push(prop)
      } else if (hasCustomField || hasCustomWidget) {
        primitives.push(prop)
      } else if (propSchema && typeof propSchema === 'object') {
        const ps = propSchema as RJSFSchema
        if (ps.type === 'object') {
          objects.push(prop)
        } else if (ps.type === 'array' && !ps.uniqueItems) {
          arrays.push(prop)
        } else {
          primitives.push(prop)
        }
      } else {
        primitives.push(prop)
      }
    }

    return {
      primitiveProperties: primitives,
      objectProperties: objects,
      externalObjectProperties: externalObjects,
      arrayProperties: arrays,
    }
  }, [properties, schemaProperties, uiSchema])

  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData)
  const hasPrimitives = primitiveProperties.length > 0
  const rootRef = useRef<HTMLDivElement>(null)

  return (
    <div ref={rootRef} className={styles.root}>
      <FormPopover.Root formRef={rootRef}>
        <Panel>
          <Panel.Header
            title={title}
            suffix={
              <>
                <NodeStaleIndicator />
                <ErrorsPopoverTrigger registry={registry} />
              </>
            }
          />
          {hasPrimitives && (
            <Panel.Body>
              <PropertyFields properties={primitiveProperties} />
            </Panel.Body>
          )}
        </Panel>

        {objectProperties.length > 0 &&
          objectProperties.map((prop) => {
            const propSchema = schemaProperties[prop.name] as RJSFSchema
            const propFieldId = `${fieldPathId.$id}_${prop.name}`

            return (
              <CollapsibleObject
                key={prop.name}
                name={prop.name}
                propSchema={propSchema}
                fieldId={propFieldId}
              >
                {prop.content}
              </CollapsibleObject>
            )
          })}

        {externalObjectProperties.length > 0 &&
          externalObjectProperties.map((prop) => {
            const propSchema = schemaProperties[prop.name] as RJSFSchema
            const propFieldId = `${fieldPathId.$id}_${prop.name}`
            return (
              <CollapsibleObject
                key={prop.name}
                name={prop.name}
                propSchema={propSchema}
                fieldId={propFieldId}
                suffix={<ExternalFieldSuffix fieldPath={prop.name} />}
              >
                {prop.content}
              </CollapsibleObject>
            )
          })}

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
  )
}

export const RootObject = memo(
  RootObjectComponent,
) as typeof RootObjectComponent
