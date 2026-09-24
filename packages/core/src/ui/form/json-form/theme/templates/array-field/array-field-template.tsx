import { useCallback } from 'react'

import {
  type ArrayFieldTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  buttonId,
  descriptionId,
  getTemplate,
  getUiOptions,
} from '@rjsf/utils'
import { useIntl } from 'react-intl'

import { Collapsible } from '#ui/collapsible'
import { messages } from '#ui/form/json-form/json-form.lang.js'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { ObjectPreview } from '#ui/form/json-form/theme/templates/object-field/object-preview.jsx'
import { getDepth } from '#ui/form/json-form/theme/templates/object-field/utils.js'

import { ArrayItems } from './array-items.js'
import styles from './styles.module.css'
import { useArrayFieldNavigation } from './use-array-field-navigation.js'

function arrayPreview(
  data: unknown,
  emptyLabel: string,
  itemCountLabel: (count: number) => string,
) {
  const arr = Array.isArray(data) ? data : []
  const count = arr.length
  if (count === 0) return emptyLabel
  return itemCountLabel(count)
}

function isUnionItemSchema(itemSchema: unknown) {
  if (
    !itemSchema ||
    typeof itemSchema !== 'object' ||
    Array.isArray(itemSchema)
  ) {
    return false
  }
  const { anyOf, oneOf } = itemSchema as { anyOf?: unknown; oneOf?: unknown }
  return Boolean(anyOf || oneOf)
}

export function ArrayFieldTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: ArrayFieldTemplateProps<T, S, F>) {
  const {
    canAdd,
    disabled,
    items,
    registry,
    fieldPathId,
    uiSchema,
    required,
    onAddClick,
    optionalDataControl,
    readonly,
    title,
    schema,
    formData,
  } = props

  const intl = useIntl()
  const fieldId = fieldPathId.$id
  const depth = getDepth(fieldPathId)
  const { isOpen, setIsOpen, virtualizerRef } = useArrayFieldNavigation(
    fieldId,
    depth,
  )

  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const ArrayFieldDescriptionTemplate = getTemplate<
    'ArrayFieldDescriptionTemplate',
    T,
    S,
    F
  >('ArrayFieldDescriptionTemplate', registry, uiOptions)
  const ArrayFieldTitleTemplate = getTemplate<
    'ArrayFieldTitleTemplate',
    T,
    S,
    F
  >('ArrayFieldTitleTemplate', registry, uiOptions)
  const DescriptionFieldTemplate = getTemplate<
    'DescriptionFieldTemplate',
    T,
    S,
    F
  >('DescriptionFieldTemplate', registry, uiOptions)

  const preview = useCallback(
    (data: unknown) =>
      arrayPreview(data, intl.formatMessage(messages.empty), (count: number) =>
        intl.formatMessage(messages.itemCount, { count }),
      ),
    [intl],
  )

  // Button templates are not overridden in the uiSchema
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates

  const editable = !readonly && !disabled
  const orderable = uiOptions.orderable !== false && editable
  const minItems = typeof schema.minItems === 'number' ? schema.minItems : 0
  const resolvedTitle = uiOptions.title || title
  const resolvedDescription = uiOptions.description || schema.description

  const addButton = uiOptions.addable !== false && (
    <AddButton
      id={buttonId(fieldPathId, 'add')}
      onClick={onAddClick}
      disabled={!editable || !canAdd}
      uiSchema={uiSchema}
      registry={registry}
    />
  )

  const arrayItems = (
    <ArrayItems
      items={items}
      isUnion={isUnionItemSchema(schema.items)}
      orderable={orderable}
      removalLocked={items.length <= minItems}
      lazy={depth >= 1}
      virtualizerRef={virtualizerRef}
    />
  )

  // At depth 2+, render as popover preview to avoid nested collapsibles
  if (depth >= 2) {
    return (
      <ObjectPreview
        title={resolvedTitle}
        description={
          resolvedDescription ? (
            // oxlint-disable-next-line react/static-components -- stable RJSF registry template
            <DescriptionFieldTemplate
              id={descriptionId(fieldPathId)}
              description={resolvedDescription}
              schema={schema}
              uiSchema={uiSchema}
              registry={registry}
            />
          ) : undefined
        }
        formData={formData}
        fieldId={fieldId}
        preview={preview}
      >
        <div className={styles['popoverContent']}>
          {arrayItems}
          {addButton}
        </div>
      </ObjectPreview>
    )
  }

  // At depth 0-1, render as collapsible
  const suffix = addButton && (
    <div className={styles['suffix']}>{addButton}</div>
  )

  return (
    <Collapsible
      title={
        // oxlint-disable-next-line react/static-components -- stable RJSF registry template
        <ArrayFieldTitleTemplate
          fieldPathId={fieldPathId}
          title={resolvedTitle}
          schema={schema}
          uiSchema={uiSchema}
          required={required}
          registry={registry}
          optionalDataControl={editable ? optionalDataControl : undefined}
        />
      }
      open={isOpen}
      onOpenChange={setIsOpen}
      suffix={suffix}
      contentClassName={styles['collapsibleContent']}
    >
      {/* oxlint-disable-next-line react/static-components -- stable RJSF registry template */}
      <ArrayFieldDescriptionTemplate
        fieldPathId={fieldPathId}
        description={resolvedDescription}
        schema={schema}
        uiSchema={uiSchema}
        registry={registry}
      />
      {arrayItems}
    </Collapsible>
  )
}
