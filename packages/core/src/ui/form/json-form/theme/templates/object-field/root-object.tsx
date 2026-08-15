import React, {
  type ComponentProps,
  type ReactNode,
  memo,
  useMemo,
  useRef,
} from 'react'

import {
  type ObjectFieldTemplatePropertyType,
  type RJSFSchema,
  type StrictRJSFSchema,
  buttonId,
  canExpand,
} from '@rjsf/utils'

import { ExternalFieldSuffix } from '#ui/form/json-form/theme/fields/external-field-status.jsx'
import { NodeStaleIndicator } from '#ui/form/json-form/theme/fields/node-stale-indicator.jsx'
import { ErrorsPopoverTrigger } from '#ui/form/json-form/theme/templates/error-list'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { Panel } from '#ui/panel'
import { FormAnchorProvider } from '#ui/popover'

import type { ObjectFieldTemplate } from './object-field.js'

import { CollapsibleObject } from './collapsible-object.js'
import { PropertyFields } from './property-fields.js'
import styles from './styles.module.css'

type PropertyKind = 'external' | 'primitive' | 'collapsible' | 'array'

function classifyProperty(propSchema: unknown, propUi: unknown): PropertyKind {
  const ui =
    propUi && typeof propUi === 'object'
      ? (propUi as Record<string, unknown>)
      : undefined
  if (ui?.['ui:field'] === 'ExternalField') return 'external'
  if (ui?.['ui:widget'] === 'CustomControlWidget' || (ui && 'ui:field' in ui)) {
    return 'primitive'
  }
  if (!propSchema || typeof propSchema !== 'object') return 'primitive'

  const schema = propSchema as RJSFSchema
  if (schema.type === 'object') {
    return uiOptionsOf(propUi)?.plain ? 'primitive' : 'collapsible'
  }
  return schema.type === 'array' && !schema.uniqueItems ? 'array' : 'primitive'
}

function uiOptionsOf(propUi: unknown) {
  if (!propUi || typeof propUi !== 'object') return
  return (
    propUi as { 'ui:options'?: { collapsed?: boolean; plain?: boolean } }
  )['ui:options']
}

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

  const { formContext: { popoverPosition, plainRoot, rootHeaderPrefix } = {} } =
    registry
  const { primitiveProperties, collapsibleProperties, arrayProperties } =
    useMemo(() => {
      const primitives: ObjectFieldTemplatePropertyType[] = []
      const collapsibles: {
        prop: ObjectFieldTemplatePropertyType
        external: boolean
      }[] = []
      const arrays: ObjectFieldTemplatePropertyType[] = []

      for (const prop of properties) {
        const kind = classifyProperty(
          schemaProperties[prop.name],
          uiSchema?.[prop.name],
        )
        if (kind === 'external') collapsibles.push({ prop, external: true })
        else if (kind === 'collapsible') {
          collapsibles.push({ prop, external: false })
        } else if (kind === 'array') arrays.push(prop)
        else primitives.push(prop)
      }

      return {
        primitiveProperties: primitives,
        collapsibleProperties: collapsibles,
        arrayProperties: arrays,
      }
    }, [properties, schemaProperties, uiSchema])

  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData)
  const hasPrimitives = primitiveProperties.length > 0
  const rootRef = useRef<HTMLDivElement>(null)

  return (
    <FormAnchorProvider formRef={rootRef} position={popoverPosition}>
      <div ref={rootRef} className={styles['root']}>
        {plainRoot ? (
          <>
            <div className={styles['plainHeader']}>
              {rootHeaderPrefix}
              {title != null && (
                <div className={styles['plainTitle']}>{title}</div>
              )}
              <NodeStaleIndicator />
              <ErrorsPopoverTrigger registry={registry} />
            </div>
            {hasPrimitives && (
              <div className={styles['fields']}>
                <PropertyFields properties={primitiveProperties} />
              </div>
            )}
          </>
        ) : (
          <Panel.Root>
            <Panel.Header
              title={title}
              prefix={rootHeaderPrefix}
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
          </Panel.Root>
        )}

        {collapsibleProperties.map(({ prop, external }) => {
          const propSchema = schemaProperties[prop.name] as RJSFSchema
          const propUi = uiSchema?.[prop.name]
          const propFieldId = `${fieldPathId.$id}_${prop.name}`
          return (
            <CollapsibleObject
              key={prop.name}
              name={prop.name}
              propSchema={propSchema}
              fieldId={propFieldId}
              uiTitle={
                propUi && typeof propUi === 'object'
                  ? (propUi['ui:title'] as string)
                  : undefined
              }
              defaultOpen={!uiOptionsOf(propUi)?.collapsed}
              suffix={
                external ? (
                  <ExternalFieldSuffix fieldPath={prop.name} />
                ) : undefined
              }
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
    </FormAnchorProvider>
  )
}

export const RootObject = memo(
  RootObjectComponent,
) as typeof RootObjectComponent
