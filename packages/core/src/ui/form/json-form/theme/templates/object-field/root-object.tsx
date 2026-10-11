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
  type RJSFValidationError,
  type Registry,
  type StrictRJSFSchema,
  type UiSchema,
  buttonId,
  canExpand,
  getUiOptions,
} from '@rjsf/utils'

import { Above } from '#ui/dialog/dialog-above.jsx'
import { ExternalFieldSuffix } from '#ui/form/json-form/theme/fields/external-field-status.jsx'
import { NodeStaleIndicator } from '#ui/form/json-form/theme/fields/node-stale-indicator.jsx'
import {
  ErrorsPopoverTrigger,
  RootErrors,
  useRootErrors,
} from '#ui/form/json-form/theme/templates/error-list'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { Panel } from '#ui/panel'
import { FormAnchorProvider } from '#ui/popover'

import type { ObjectFieldTemplate } from './object-field.js'

import { CollapsibleObject } from './collapsible-object.js'
import { PropertyFields } from './property-fields.js'
import styles from './styles.module.css'
import { classifyProperty } from './utils.js'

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

const EMPTY_ERRORS: RJSFValidationError[] = []

const COLLAPSED_PANEL = { collapsible: true, defaultOpen: false } as const

function RootFields({
  rootErrors,
  properties,
  className,
}: {
  rootErrors: RJSFValidationError[]
  properties: ObjectFieldTemplatePropertyType[]
  className?: string
}) {
  return (
    <>
      <RootErrors errors={rootErrors} className={className} />
      {properties.length > 0 && <PropertyFields properties={properties} />}
    </>
  )
}

function groupProperties<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(
  properties: ObjectFieldTemplatePropertyType[],
  schemaProperties: Record<string, unknown>,
  uiSchema: UiSchema<T, S, F> | undefined,
) {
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
}

function CollapsibleProperty({
  prop,
  external,
  propSchema,
  uiSchema,
  fieldId,
}: {
  prop: ObjectFieldTemplatePropertyType
  external: boolean
  propSchema: RJSFSchema
  uiSchema: UiSchema | undefined
  fieldId: string
}) {
  const { title: uiTitle, collapsed } = getUiOptions(uiSchema)
  return (
    <CollapsibleObject
      name={prop.name}
      propSchema={propSchema}
      fieldId={fieldId}
      uiTitle={uiTitle}
      defaultOpen={!collapsed}
      suffix={
        external ? <ExternalFieldSuffix fieldPath={prop.name} /> : undefined
      }
    >
      {prop.content}
    </CollapsibleObject>
  )
}

interface RootShellProps<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
> {
  title?: ReactNode
  prefix?: ReactNode
  suffix?: ReactNode
  registry: Registry<T, S, F>
  rootErrors: RJSFValidationError[]
  properties: ObjectFieldTemplatePropertyType[]
  collapsed?: boolean
  /** Rendered after the fields inside the root panel body */
  bodyEnd?: ReactNode
}

function PlainRootShell<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>({
  title,
  prefix,
  registry,
  rootErrors,
  properties,
}: RootShellProps<T, S, F>) {
  const showBody = rootErrors.length > 0 || properties.length > 0
  return (
    <>
      <div className={styles['plainHeader']}>
        {prefix}
        {title != null && <div className={styles['plainTitle']}>{title}</div>}
        <NodeStaleIndicator />
        <ErrorsPopoverTrigger registry={registry} />
      </div>
      {showBody && (
        <div className={styles['fields']}>
          <RootFields rootErrors={rootErrors} properties={properties} />
        </div>
      )}
    </>
  )
}

function PanelRootShell<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>({
  title,
  prefix,
  registry,
  rootErrors,
  properties,
  collapsed = false,
  bodyEnd,
  suffix,
}: RootShellProps<T, S, F>) {
  const showBody =
    rootErrors.length > 0 || properties.length > 0 || bodyEnd != null
  return (
    <Panel.Root {...(collapsed && COLLAPSED_PANEL)}>
      <Panel.Header
        title={title}
        prefix={prefix}
        suffix={
          <>
            <NodeStaleIndicator />
            <ErrorsPopoverTrigger registry={registry} />
            {suffix}
          </>
        }
      />
      {showBody && (
        <Panel.Body>
          <RootFields
            rootErrors={rootErrors}
            properties={properties}
            className={styles['errorsInPanel']}
          />
          {bodyEnd}
        </Panel.Body>
      )}
    </Panel.Root>
  )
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
    formContext: {
      popoverPosition,
      plainRoot,
      rootHeaderPrefix,
      rootHeaderSuffix,
      rootErrorsPlacement = 'inside',
      rootCollapsed,
      rootChildren,
    } = {},
  } = registry
  const { primitiveProperties, collapsibleProperties, arrayProperties } =
    useMemo(
      () => groupProperties(properties, schemaProperties, uiSchema),
      [properties, schemaProperties, uiSchema],
    )

  const showAddButton = canExpand<T, S, F>(schema, uiSchema, formData)
  const rootErrors = useRootErrors()
  const errorsAbove = rootErrorsPlacement === 'above'
  const shell = {
    title,
    prefix: rootHeaderPrefix,
    suffix: rootHeaderSuffix,
    registry,
    rootErrors: errorsAbove ? EMPTY_ERRORS : rootErrors,
    properties: primitiveProperties,
    collapsed: rootCollapsed,
    bodyEnd: rootChildren,
  }
  const rootRef = useRef<HTMLDivElement>(null)

  return (
    <FormAnchorProvider formRef={rootRef} position={popoverPosition}>
      <div ref={rootRef} className={styles['root']}>
        {errorsAbove && (
          <Above>
            <RootErrors errors={rootErrors} />
          </Above>
        )}
        {plainRoot ? (
          <PlainRootShell {...shell} />
        ) : (
          <PanelRootShell {...shell} />
        )}

        {collapsibleProperties.map(({ prop, external }) => (
          <CollapsibleProperty
            key={prop.name}
            prop={prop}
            external={external}
            propSchema={schemaProperties[prop.name] as RJSFSchema}
            uiSchema={uiSchema?.[prop.name]}
            fieldId={`${fieldPathId.$id}_${prop.name}`}
          />
        ))}

        {arrayProperties.map((prop) => (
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
