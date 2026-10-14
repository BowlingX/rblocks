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
import { takesNoInput } from '#ui/form/json-form/theme/fields/takes-no-input.js'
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
  const primitiveProperties: ObjectFieldTemplatePropertyType[] = []
  const collapsibleProperties: {
    prop: ObjectFieldTemplatePropertyType
    external: boolean
  }[] = []
  const arrayProperties: ObjectFieldTemplatePropertyType[] = []

  for (const prop of properties) {
    const kind = classifyProperty(
      schemaProperties[prop.name],
      uiSchema?.[prop.name],
    )
    if (kind === 'array') arrayProperties.push(prop)
    else if (kind === 'primitive') primitiveProperties.push(prop)
    else collapsibleProperties.push({ prop, external: kind === 'external' })
  }

  return { primitiveProperties, collapsibleProperties, arrayProperties }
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
      defaultOpen={!collapsed && !(external && takesNoInput(propSchema))}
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

function RootShell<T, S extends StrictRJSFSchema, F extends FormContextType>({
  title,
  registry,
  properties,
}: Pick<RootShellProps<T, S, F>, 'title' | 'registry' | 'properties'>) {
  const {
    formContext: {
      plainRoot,
      rootHeaderPrefix,
      rootHeaderSuffix,
      rootErrorsPlacement = 'inside',
      rootCollapsed,
      rootChildren,
    } = {},
  } = registry
  const rootErrors = useRootErrors()
  const errorsAbove = rootErrorsPlacement === 'above'
  const Shell = plainRoot ? PlainRootShell : PanelRootShell
  const shell = {
    title,
    prefix: rootHeaderPrefix,
    suffix: rootHeaderSuffix,
    registry,
    rootErrors: errorsAbove ? EMPTY_ERRORS : rootErrors,
    properties,
    collapsed: rootCollapsed,
    bodyEnd: rootChildren,
  }

  return (
    <>
      {errorsAbove && (
        <Above>
          <RootErrors errors={rootErrors} />
        </Above>
      )}
      <Shell {...shell} />
    </>
  )
}

function AddPropertyButton<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(props: RootObjectProps<T, S, F>) {
  const { schema, uiSchema, formData, registry } = props
  if (!canExpand<T, S, F>(schema, uiSchema, formData)) return null
  const { AddButton } = registry.templates.ButtonTemplates
  return (
    <div className={styles['addButtonWrapper']}>
      <AddButton
        id={buttonId(props.fieldPathId, 'add')}
        className="object-property-expand"
        onClick={props.onAddProperty}
        disabled={props.disabled || props.readonly}
        uiSchema={uiSchema}
        registry={registry}
      />
    </div>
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
>(props: RootObjectProps<T, S, F>) {
  const { properties, schemaProperties, uiSchema, fieldPathId, registry } =
    props
  const { primitiveProperties, collapsibleProperties, arrayProperties } =
    useMemo(
      () => groupProperties(properties, schemaProperties, uiSchema),
      [properties, schemaProperties, uiSchema],
    )
  const rootRef = useRef<HTMLDivElement>(null)

  return (
    <FormAnchorProvider
      formRef={rootRef}
      position={registry.formContext?.popoverPosition}
    >
      <div ref={rootRef} className={styles['root']}>
        <RootShell
          title={props.title}
          registry={registry}
          properties={primitiveProperties}
        />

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

        <AddPropertyButton {...props} />
      </div>
    </FormAnchorProvider>
  )
}

export const RootObject = memo(
  RootObjectComponent,
) as typeof RootObjectComponent
