import { createContext, use } from 'react'

import {
  type ObjectFieldTemplateProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  getTemplate,
  getUiOptions,
  titleId,
} from '@rjsf/utils'
import { useIntl } from 'react-intl'

import { messages } from '#ui/form/json-form/json-form.lang.js'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

import { DeepNestedObject } from './deep-nested-object.js'
import { NestedObject } from './nested-object.js'
import { RootObject } from './root-object.js'
import { getDepth } from './utils.js'

const RenderObjectFlatContext = createContext(false)

export function useRenderObjectFlat() {
  return use(RenderObjectFlatContext)
}

export { RenderObjectFlatContext }

const EMPTY_SCHEMA_PROPERTIES: Record<string, never> = {}

/**
 * ObjectFieldTemplate that renders nested objects as collapsibles or popovers.
 * - Root object (depth 0): primitives in Panel, object fields in Collapsibles
 * - First-level nested objects (depth 1): rendered inside collapsibles
 * - Deeper nesting (depth 2+): rendered as popover with preview
 */
export function ObjectFieldTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  fieldPathId,
  schema,
  title,
  uiSchema,
  registry,
  required,
  readonly,
  optionalDataControl,
  disabled,
  ...rest
}: ObjectFieldTemplateProps<T, S, F>) {
  const intl = useIntl()
  const depth = getDepth(fieldPathId)
  const renderFlat = useRenderObjectFlat()
  const schemaProperties = schema.properties || EMPTY_SCHEMA_PROPERTIES

  // When inside an ExternalField, render as flat fields (NestedObject) and reset context
  if (renderFlat) {
    return (
      <RenderObjectFlatContext value={false}>
        <NestedObject<T, S, F>
          registry={registry}
          schema={schema}
          uiSchema={uiSchema}
          fieldPathId={fieldPathId}
          {...rest}
        />
      </RenderObjectFlatContext>
    )
  }

  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const TitleFieldTemplate = getTemplate<'TitleFieldTemplate', T, S, F>(
    'TitleFieldTemplate',
    registry,
    uiOptions,
  )
  const showOptionalDataControlInTitle = !readonly && !disabled

  // Root level (depth 0): primitives in Panel, then objects in Collapsibles
  if (depth === 0) {
    const plainRoot = registry.formContext?.plainRoot
    const rootTitle =
      plainRoot && !title ? undefined : (
        // oxlint-disable-next-line react/static-components -- stable RJSF registry template
        <TitleFieldTemplate
          id={titleId(fieldPathId)}
          // Callers override via `ui:title` (or JsonForm's `title` prop). The
          // default keeps the header populated so the errors-trigger suffix has
          // a sibling, even when no semantic title is provided.
          title={title || intl.formatMessage(messages.properties)}
          required={required}
          schema={schema}
          uiSchema={uiSchema}
          registry={registry}
          optionalDataControl={
            showOptionalDataControlInTitle ? optionalDataControl : undefined
          }
        />
      )

    return (
      <RootObject<T, S, F>
        title={rootTitle}
        registry={registry}
        fieldPathId={fieldPathId}
        uiSchema={uiSchema}
        readonly={readonly}
        disabled={disabled}
        schemaProperties={schemaProperties}
        schema={schema}
        {...rest}
      />
    )
  }

  // Depth 1 (inside collapsible): render fields directly
  if (depth === 1) {
    return (
      <NestedObject<T, S, F>
        registry={registry}
        schema={schema}
        uiSchema={uiSchema}
        fieldPathId={fieldPathId}
        {...rest}
      />
    )
  }

  // Depth 2+: render as a popover with preview
  return (
    <DeepNestedObject<T, S, F>
      title={title || intl.formatMessage(messages.object)}
      schema={schema}
      registry={registry}
      fieldPathId={fieldPathId}
      {...rest}
    />
  )
}
