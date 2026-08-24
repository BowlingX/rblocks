'use client'

import { useMemo } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { byOrderIndexAsc, useDocumentVariants } from '#cms/document-variants'
import { Preview, type PreviewVariantItem } from '#ui/preview'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import {
  usePreviewExit,
  usePreviewSource,
  useSearchParamValue,
  useSimulatedDate,
  useSymbolVariantParam,
} from './use-preview-mode.js'
import { usePreviewResolution } from './use-preview-resolution.js'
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

/** Back, reload and fullscreen; hosted in the topbar's menubar slot. */
export function PreviewTopbarNav() {
  const exit = usePreviewExit()
  return <Preview.MenuControls onBack={exit} />
}

/** Viewport and simulation controls for the actions slot. */
export function PreviewTopbarSelection() {
  const intl = useIntl()
  const { documentId, isNested } = usePreviewTarget()
  const resolution = usePreviewResolution()
  const { setValue: setAt } = useSimulatedDate()
  const { setSource } = usePreviewSource()
  const { setValue: setSymbolVariant } = useSymbolVariantParam()
  const { setValue: setRootVariant } = useSearchParamValue('v')
  const { variants } = useDocumentVariants(
    documentId,
    resolution.selectedVariantId,
  )

  const handleSelectVariant = isNested ? setSymbolVariant : setRootVariant

  const items = useMemo(
    () => buildVariantItems(intl, variants, resolution.activeAtDateId),
    [intl, variants, resolution.activeAtDateId],
  )

  return (
    <div className={styles['topbarControls']}>
      <Preview.MenuViewportSelection />
      <Preview.MenuSimulation
        source={resolution.source}
        onSourceChange={setSource}
        items={items}
        variantId={resolution.selectedVariantId}
        resolvedVariantId={resolution.resolvedVariantId}
        servingVariantId={resolution.activeAtDateId}
        onSelectVariant={handleSelectVariant}
        date={resolution.at}
        onDateChange={setAt}
      />
    </div>
  )
}
