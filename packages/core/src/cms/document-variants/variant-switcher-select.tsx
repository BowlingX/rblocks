'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'
import { useSearchParams } from 'react-router'

import { Field } from '#ui/form/field'
import { Select, type SelectOption } from '#ui/form/select'

import { useDocumentVariants } from './use-document-variants.js'
import { byOrderIndexDesc } from './variant-order.js'
import { messages } from './variant-switcher-select.lang.js'

interface VariantSwitcherSelectProps {
  documentId: string
}

export function VariantSwitcherSelect({
  documentId,
}: VariantSwitcherSelectProps) {
  const intl = useIntl()
  const [params, setParams] = useSearchParams()
  const activeId = params.get('v')
  const { variants, activeVariant } = useDocumentVariants(documentId, activeId)

  const options = useMemo<SelectOption<string>[]>(
    () =>
      [...variants]
        .toSorted(byOrderIndexDesc)
        .map((v) => ({ value: v.rowId, label: v.displayName })),
    [variants],
  )

  const handleChange = useCallback(
    (rowId: string | null) => {
      if (!rowId) return
      const next = new URLSearchParams(params)
      next.set('v', rowId)
      setParams(next, { replace: false })
    },
    [params, setParams],
  )

  if (variants.length < 2) return null

  return (
    <Field
      name="activeVariant"
      label={intl.formatMessage(messages.activeVariantLabel)}
    >
      <Select<SelectOption<string>>
        options={options}
        value={activeVariant?.rowId ?? null}
        onValueChange={handleChange}
      />
    </Field>
  )
}
