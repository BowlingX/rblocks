'use client'

import { useMemo } from 'react'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'

import { FormattedMessage } from 'react-intl'

import { RenderObjectFlatContext } from '#ui/form/json-form/theme/templates/object-field/object-field.jsx'
import { ObjectPreview } from '#ui/form/json-form/theme/templates/object-field/object-preview.jsx'
import {
  fieldPathOf,
  getDepth,
} from '#ui/form/json-form/theme/templates/object-field/utils.js'
import { Text } from '#ui/text'

import { ExternalFieldSuffix } from './external-field-status.js'
import { messages } from './external-field.lang.js'
import { takesNoInput } from './takes-no-input.js'

export function ExternalField<T = unknown, S extends RJSFSchema = RJSFSchema>(
  props: FieldProps<T, S>,
) {
  const { schema, uiSchema, formData, registry, fieldPathId, onChange, name } =
    props

  const depth = getDepth(fieldPathId)
  const fieldPath = fieldPathOf(fieldPathId)

  const SchemaField = registry.fields['SchemaField']!

  const fieldSchema = useMemo(() => {
    const s = { ...schema }
    delete s.title
    return s
  }, [schema])

  const fieldUiSchema = useMemo(
    () => ({
      ...uiSchema,
      'ui:field': undefined,
      'ui:options': undefined,
    }),
    [uiSchema],
  )

  const title = schema.title ?? uiSchema?.['ui:title'] ?? name

  const innerContent = takesNoInput(fieldSchema) ? (
    <Text variant="secondary" size="sm">
      <FormattedMessage {...messages.configuredBySchema} />
    </Text>
  ) : (
    <RenderObjectFlatContext value={true}>
      <SchemaField
        {...props}
        schema={fieldSchema as S}
        uiSchema={fieldUiSchema}
        formData={formData}
        onChange={onChange}
      />
    </RenderObjectFlatContext>
  )

  // Depth 1 (root-level property): container and status handled by root-object's CollapsibleObject
  if (depth <= 1) {
    return innerContent
  }

  // Depth 2+: render as popover with preview, like DeepNestedObject
  return (
    <ObjectPreview
      title={title}
      formData={formData}
      schema={fieldSchema as S}
      fieldId={fieldPathId.$id}
      suffix={<ExternalFieldSuffix fieldPath={fieldPath} />}
    >
      {innerContent}
    </ObjectPreview>
  )
}
