'use client'

import { useCallback, useMemo } from 'react'

import { type IntlShape, useIntl } from 'react-intl'
import { useSearchParams } from 'react-router'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { byOrderIndexAsc, useDocumentVariants } from '#cms/document-variants'
import { Preview, type PreviewVariantItem } from '#ui/preview'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import type { PreviewSimulationSettings } from '../../../ui/preview/preview-simulation-form.js'

import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import { usePreviewExit } from './use-preview-mode.js'
import { usePreviewResolution } from './use-preview-resolution.js'
import { usePreviewTarget } from './use-preview-target.js'
import { useSitePreviewActions } from './use-site-preview-actions.js'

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

/** Navigation and site preview actions in the topbar's left group. */
export function PreviewTopbarNav() {
  const exit = usePreviewExit()
  const sitePreview = useSitePreviewActions()
  return <Preview.MenuControls onBack={exit} sitePreview={sitePreview} />
}

/** Viewport and simulation controls for the actions slot. */
export function PreviewTopbarSelection() {
  const intl = useIntl()
  const { documentId, isNested } = usePreviewTarget()
  const resolution = usePreviewResolution()
  const [, setParams] = useSearchParams()
  const { variants } = useDocumentVariants(
    documentId,
    resolution.selectedVariantId,
  )

  const variantKey = isNested ? 'sv' : 'v'
  const changeSettings = useCallback(
    (settings: PreviewSimulationSettings) => {
      const changes = {
        source: settings.source === 'live' ? 'live' : null,
        at: settings.at,
        [variantKey]: settings.variantId,
      }
      setParams((current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value == null) next.delete(key)
          else next.set(key, value)
        }
        return next
      })
    },
    [variantKey, setParams],
  )

  const items = useMemo(
    () => buildVariantItems(intl, variants, resolution.activeAtDateId),
    [intl, variants, resolution.activeAtDateId],
  )

  return (
    <div className={styles['topbarControls']}>
      <Preview.MenuViewportSelection />
      <Preview.MenuSimulation
        source={resolution.source}
        onChange={changeSettings}
        items={items}
        variantId={resolution.selectedVariantId}
        resolvedVariantId={resolution.resolvedVariantId}
        servingVariantId={resolution.activeAtDateId}
        date={resolution.at}
      />
    </div>
  )
}
