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
import { RecordObject } from './record-object.js'
import { RootObject } from './root-object.js'
import { framesItself, getDepth } from './utils.js'

const RenderObjectFlatContext = createContext(false)

export function useRenderObjectFlat() {
  return use(RenderObjectFlatContext)
}

export { RenderObjectFlatContext }

const EMPTY_SCHEMA_PROPERTIES: Record<string, never> = {}

function RootObjectField<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>({
  title,
  required,
  optionalDataControl,
  ...props
}: ObjectFieldTemplateProps<T, S, F>) {
  const intl = useIntl()
  const { fieldPathId, schema, uiSchema, registry, readonly, disabled } = props
  const TitleFieldTemplate = getTemplate(
    'TitleFieldTemplate',
    registry,
    getUiOptions<T, S, F>(uiSchema),
  )
  const rootTitle =
    registry.formContext?.plainRoot && !title ? undefined : (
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
          !readonly && !disabled ? optionalDataControl : undefined
        }
      />
    )

  return (
    <RootObject<T, S, F>
      title={rootTitle}
      schemaProperties={schema.properties || EMPTY_SCHEMA_PROPERTIES}
      {...props}
    />
  )
}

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
  title,
  optionalDataControl,
  ...objectProps
}: ObjectFieldTemplateProps<T, S, F>) {
  const intl = useIntl()
  const renderFlat = useRenderObjectFlat()
  const depth = getDepth(objectProps.fieldPathId)

  // When inside an ExternalField, render as flat fields (NestedObject) and reset context
  if (renderFlat) {
    return (
      <RenderObjectFlatContext value={false}>
        <NestedObject<T, S, F> {...objectProps} />
      </RenderObjectFlatContext>
    )
  }

  if (depth === 0) {
    return (
      <RootObjectField<T, S, F>
        title={title}
        optionalDataControl={optionalDataControl}
        {...objectProps}
      />
    )
  }

  // Depth 1 (inside collapsible): render fields directly
  if (depth === 1) {
    return framesItself(objectProps.schema, objectProps.uiSchema) ? (
      <RecordObject<T, S, F> title={title} {...objectProps} />
    ) : (
      <NestedObject<T, S, F> {...objectProps} />
    )
  }

  // Depth 2+: render as a popover with preview
  return (
    <DeepNestedObject<T, S, F>
      title={title || intl.formatMessage(messages.object)}
      {...objectProps}
    />
  )
}
