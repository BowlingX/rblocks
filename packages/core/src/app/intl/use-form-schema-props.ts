import { useMemo } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

type SchemaFactory = (
  intl: IntlShape,
) => Parameters<typeof componentSchemaToFormSchemaProps>[0]

export function useFormSchemaProps(create: SchemaFactory) {
  const intl = useIntl()
  return useMemo(
    () => componentSchemaToFormSchemaProps(create(intl)),
    [create, intl],
  )
}
