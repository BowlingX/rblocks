'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'
import { type IntlShape, useIntl } from 'react-intl'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { byOrderIndexAsc, useDocumentVariants } from '#cms/document-variants'
import { FetchActiveVariantAtQuery } from '#cms/preview/operations.js'
import { Preview, type PreviewVariantItem } from '#ui/preview'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import {
  usePreviewExit,
  useSearchParamValue,
  useSimulatedDate,
  useSymbolVariantParam,
} from './use-preview-mode.js'
import { usePreviewTarget } from './use-preview-target.js'

function formatOpenEnded(
  intl: IntlShape,
  startAt: string | null,
  endAt: string | null,
) {
  if (startAt) {
    return intl.formatMessage(messages.activeFrom, {
      date: intl.formatDate(startAt, DATETIME_DISPLAY_FORMAT),
    })
  }
  if (endAt) {
    return intl.formatMessage(messages.activeUntil, {
      date: intl.formatDate(endAt, DATETIME_DISPLAY_FORMAT),
    })
  }
  return intl.formatMessage(messages.alwaysActive)
}

function formatSchedule(
  intl: IntlShape,
  startAt: string | null,
  endAt: string | null,
) {
  if (startAt && endAt) {
    return intl.formatDateTimeRange(
      new Date(startAt),
      new Date(endAt),
      DATETIME_DISPLAY_FORMAT,
    )
  }
  return formatOpenEnded(intl, startAt, endAt)
}

function buildVariantItems(
  intl: IntlShape,
  variants: DocumentVariantData[],
  activeAtDateId: string | null,
): PreviewVariantItem[] {
  if (variants.length < 2) return []
  return variants.toSorted(byOrderIndexAsc).map((variant) => ({
    id: variant.rowId,
    label: variant.displayName,
    schedule: formatSchedule(
      intl,
      variant.startAt ?? null,
      variant.endAt ?? null,
    ),
    activeAtDate: variant.rowId === activeAtDateId,
  }))
}

function useActiveVariantAt(documentId: string | null, at: string | null) {
  const { data } = useQuery(FetchActiveVariantAtQuery, {
    variables: { documentId: documentId ?? '', at },
    skip: !documentId,
  })
  return data?.resolveActiveVariant?.rowId ?? null
}

/** Back, reload and fullscreen; hosted in the topbar's menubar slot. */
export function PreviewTopbarNav() {
  const exit = usePreviewExit()
  return <Preview.MenuControls onBack={exit} />
}

/** Viewport, variant and date-simulation controls for the actions slot. */
export function PreviewTopbarSelection() {
  const intl = useIntl()
  const { documentId, variantId, isNested } = usePreviewTarget()
  const { value: at, setValue: setAt } = useSimulatedDate()
  const { setValue: setSymbolVariant } = useSymbolVariantParam()
  const { setValue: setRootVariant } = useSearchParamValue('v')
  const { variants } = useDocumentVariants(documentId, variantId)
  const activeAtDateId = useActiveVariantAt(documentId, at)

  const handleSelectVariant = isNested ? setSymbolVariant : setRootVariant

  const items = useMemo(
    () => buildVariantItems(intl, variants, activeAtDateId),
    [intl, variants, activeAtDateId],
  )

  return (
    <div className={styles['topbarControls']}>
      <Preview.MenuViewportSelection />
      <Preview.MenuVariantSelection
        items={items}
        value={variantId}
        onSelect={handleSelectVariant}
      />
      <Preview.MenuDateSimulation value={at} onChange={setAt} />
    </div>
  )
}
