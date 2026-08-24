'use client'

import { useCallback, useId, useMemo } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import { Badge } from '#ui/badge'
import { Field } from '#ui/form/field'
import { Select, type SelectOption } from '#ui/form/select'
import { Text } from '#ui/text'

import {
  type PreviewSource,
  type PreviewVariantItem,
} from './preview-simulation-shared.js'
import { messages } from './preview.lang.js'

export function variantOption(
  intl: IntlShape,
  item: PreviewVariantItem,
): SelectOption<string> {
  return {
    value: item.id,
    label: item.label,
    description: (item.schedule || item.activeAtDate) && (
      <>
        {item.schedule}
        {item.activeAtDate && (
          <Badge variant="success">
            {intl.formatMessage(messages.variantActive)}
          </Badge>
        )}
      </>
    ),
  }
}

function lockedHint(
  intl: IntlShape,
  source: PreviewSource,
  variant: string | null,
) {
  if (variant) {
    return intl.formatMessage(
      source === 'live'
        ? messages.lockedByLiveVariant
        : messages.lockedByDateVariant,
      { variant },
    )
  }
  return intl.formatMessage(
    source === 'live' ? messages.lockedByLive : messages.lockedByDate,
  )
}

function variantHint(
  intl: IntlShape,
  locked: boolean,
  source: PreviewSource,
  renderedName: string | null,
  servingName: string | null,
) {
  if (locked) return lockedHint(intl, source, renderedName)
  return servingName
    ? intl.formatMessage(messages.liveNow, { variant: servingName })
    : null
}

export function VariantField({
  options,
  value,
  locked,
  source,
  onSelect,
  renderedName,
  servingName,
}: {
  options: SelectOption<string>[]
  value: string | null
  locked: boolean
  source: PreviewSource
  onSelect: (id: string) => void
  renderedName: string | null
  servingName: string | null
}) {
  const intl = useIntl()
  const hintId = useId()
  const hint = variantHint(intl, locked, source, renderedName, servingName)

  const handleChange = useCallback(
    (next: unknown) => {
      if (typeof next === 'string' && next) onSelect(next)
    },
    [onSelect],
  )

  const triggerProps = useMemo(
    () => ({ 'aria-describedby': hint ? hintId : undefined }),
    [hint, hintId],
  )

  return (
    <>
      <Field label={intl.formatMessage(messages.variantMenu)}>
        <Select
          options={options}
          value={value}
          onValueChange={handleChange}
          disabled={locked}
          triggerProps={triggerProps}
        />
      </Field>
      {hint != null && (
        <Text render={<p id={hintId} />} variant="secondary" size="sm">
          {hint}
        </Text>
      )}
    </>
  )
}
