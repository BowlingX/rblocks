import { type ComponentProps, type ReactNode, useCallback } from 'react'

import {
  type ArrayFieldTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  type UIOptionsType,
  buttonId,
  descriptionId,
  getTemplate,
  getUiOptions,
  isObject,
} from '@rjsf/utils'
import { type IntlShape, useIntl } from 'react-intl'

import { Collapsible } from '#ui/collapsible'
import { messages } from '#ui/form/json-form/json-form.lang.js'
import { useFieldHeader } from '#ui/form/json-form/theme/field-header-context.jsx'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { ObjectPreview } from '#ui/form/json-form/theme/templates/object-field/object-preview.jsx'
import { getDepth } from '#ui/form/json-form/theme/templates/object-field/utils.js'

import { ArrayItems } from './array-items.js'
import styles from './styles.module.css'
import { useArrayFieldNavigation } from './use-array-field-navigation.js'

function arrayPreview(intl: IntlShape, data: unknown) {
  const count = Array.isArray(data) ? data.length : 0
  return count === 0
    ? intl.formatMessage(messages.empty)
    : intl.formatMessage(messages.itemCount, { count })
}

function isUnionItemSchema(itemSchema: unknown) {
  if (!isObject(itemSchema)) return false
  const { anyOf, oneOf } = itemSchema as { anyOf?: unknown; oneOf?: unknown }
  return Boolean(anyOf || oneOf)
}

type ArrayPartProps<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
> = ArrayFieldTemplateProps<T, S, F> & { uiOptions: UIOptionsType<T, S, F> }

function arrayHeading<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>({ uiOptions, title, schema }: ArrayPartProps<T, S, F>) {
  return {
    title: uiOptions.title || title,
    description: uiOptions.description || schema.description,
  }
}

function ArrayFieldPopover<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(props: ArrayPartProps<T, S, F> & { children: ReactNode; suffix: ReactNode }) {
  const { fieldPathId, schema, uiSchema, registry, formData, children } = props
  const intl = useIntl()
  const { uiOptions } = props
  const { title, description } = arrayHeading(props)
  const DescriptionFieldTemplate = getTemplate(
    'DescriptionFieldTemplate',
    registry,
    uiOptions,
  )
  const preview = useCallback(
    (data: unknown) => arrayPreview(intl, data),
    [intl],
  )

  return (
    <ObjectPreview
      title={title}
      description={
        description ? (
          // oxlint-disable-next-line react/static-components -- stable RJSF registry template
          <DescriptionFieldTemplate
            id={descriptionId(fieldPathId)}
            description={description}
            schema={schema}
            uiSchema={uiSchema}
            registry={registry}
          />
        ) : undefined
      }
      formData={formData}
      fieldId={fieldPathId.$id}
      preview={preview}
      suffix={props.suffix}
    >
      <div className={styles['popoverContent']}>{children}</div>
    </ObjectPreview>
  )
}

type ArrayFieldCollapsibleProps<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
> = ArrayPartProps<T, S, F> &
  Pick<
    ComponentProps<typeof Collapsible>,
    'open' | 'onOpenChange' | 'suffix' | 'children'
  >

function ArrayFieldCollapsible<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>(props: ArrayFieldCollapsibleProps<T, S, F>) {
  const { fieldPathId, schema, uiSchema, registry, required } = props
  const { readonly, disabled, optionalDataControl, uiOptions } = props
  const { title, description } = arrayHeading(props)
  const ArrayFieldTitleTemplate = getTemplate(
    'ArrayFieldTitleTemplate',
    registry,
    uiOptions,
  )
  const ArrayFieldDescriptionTemplate = getTemplate(
    'ArrayFieldDescriptionTemplate',
    registry,
    uiOptions,
  )

  return (
    <Collapsible
      title={
        // oxlint-disable-next-line react/static-components -- stable RJSF registry template
        <ArrayFieldTitleTemplate
          fieldPathId={fieldPathId}
          title={title}
          schema={schema}
          uiSchema={uiSchema}
          required={required}
          registry={registry}
          optionalDataControl={
            !readonly && !disabled ? optionalDataControl : undefined
          }
        />
      }
      open={props.open}
      onOpenChange={props.onOpenChange}
      suffix={props.suffix}
      contentClassName={styles['collapsibleContent']}
    >
      {/* oxlint-disable-next-line react/static-components -- stable RJSF registry template */}
      <ArrayFieldDescriptionTemplate
        fieldPathId={fieldPathId}
        description={description}
        schema={schema}
        uiSchema={uiSchema}
        registry={registry}
      />
      {props.children}
    </Collapsible>
  )
}

export function ArrayFieldTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: ArrayFieldTemplateProps<T, S, F>) {
  const { items, fieldPathId, uiSchema, readonly, disabled, schema } = props
  const { registry, onAddClick, canAdd } = props
  const depth = getDepth(fieldPathId)
  const { suffix } = useFieldHeader()
  const { isOpen, setIsOpen, virtualizerRef } = useArrayFieldNavigation(
    fieldPathId.$id,
    depth,
  )
  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const minItems = typeof schema.minItems === 'number' ? schema.minItems : 0
  // Button templates are not overridden in the uiSchema
  const { AddButton } = registry.templates.ButtonTemplates
  const addButton = uiOptions.addable !== false && (
    <AddButton
      id={buttonId(fieldPathId, 'add')}
      onClick={onAddClick}
      disabled={readonly || disabled || !canAdd}
      uiSchema={uiSchema}
      registry={registry}
    />
  )
  const arrayItems = (
    <ArrayItems
      items={items}
      isUnion={isUnionItemSchema(schema.items)}
      orderable={uiOptions.orderable !== false && !readonly && !disabled}
      removalLocked={items.length <= minItems}
      lazy={depth >= 1}
      virtualizerRef={virtualizerRef}
    />
  )

  // At depth 2+, render as popover preview to avoid nested collapsibles
  if (depth >= 2) {
    return (
      <ArrayFieldPopover<T, S, F>
        {...props}
        uiOptions={uiOptions}
        suffix={suffix}
      >
        {arrayItems}
        {addButton}
      </ArrayFieldPopover>
    )
  }

  return (
    <ArrayFieldCollapsible<T, S, F>
      {...props}
      uiOptions={uiOptions}
      open={isOpen}
      onOpenChange={setIsOpen}
      suffix={
        (addButton || suffix) && (
          <div className={styles['suffix']}>
            {addButton}
            {suffix}
          </div>
        )
      }
    >
      {arrayItems}
    </ArrayFieldCollapsible>
  )
}
