'use client'

import { type ComponentProps, useMemo } from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { Panel, framelessPanels } from '#ui/panel'
import { Popover } from '#ui/popover'

import { menuTriggerClassName } from './preview-menu-trigger.js'
import {
  PreviewSimulationForm,
  type PreviewSimulationSettings,
} from './preview-simulation-form.js'
import {
  type PreviewSource,
  type PreviewVariantItem,
} from './preview-simulation-shared.js'
import { TriggerSummary } from './preview-simulation-trigger.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'

function TriggerButton(props: ComponentProps<'button'>) {
  return <button type="button" {...props} />
}

const POSITIONER_PROPS = { sideOffset: 8, align: 'end' as const }

function labelOf(items: PreviewVariantItem[], id: string | null) {
  return items.find((item) => item.id === id)?.label ?? null
}

function shownVariant(props: PreviewMenuSimulationProps) {
  const locked = props.source === 'live' || props.date != null
  const id = locked ? props.resolvedVariantId : props.variantId
  return { locked, id, label: labelOf(props.items, id) }
}

export interface PreviewMenuSimulationProps {
  source: PreviewSource
  onChange: (settings: PreviewSimulationSettings) => void
  items: PreviewVariantItem[]
  /** User-selected draft variant; shown while unlocked. */
  variantId: string | null
  /** Variant rendered while locked (date simulation or live source). */
  resolvedVariantId: string | null
  /** Variant the live site serves at the simulated date or now. */
  servingVariantId: string | null
  date: string | null
  className?: string
}

function SimulationPanel({
  variant,
  ...props
}: PreviewMenuSimulationProps & { variant: ReturnType<typeof shownVariant> }) {
  const intl = useIntl()
  const servingName = labelOf(props.items, props.servingVariantId)
  const hint = variant.locked
    ? intl.formatMessage(
        props.source === 'live'
          ? messages.lockedByLiveVariant
          : messages.lockedByDateVariant,
        { variant: variant.label ?? '—' },
      )
    : servingName
      ? intl.formatMessage(messages.liveNow, { variant: servingName })
      : null
  return (
    <Panel.Root>
      <Panel.Header title={intl.formatMessage(messages.previewSettings)} />
      <Panel.Body gap="md">
        <PreviewSimulationForm {...props} />
        <p className={styles['simulationHint']}>{hint}</p>
      </Panel.Body>
    </Panel.Root>
  )
}

/**
 * Preview simulation popover: Draft/Live source, simulated date and variant
 * selection; a set date or the live source locks the select to the rendered variant.
 */
export function MenuSimulation(props: PreviewMenuSimulationProps) {
  const intl = useIntl()
  const variant = shownVariant(props)
  const popupProps = useMemo(
    () => ({
      className: cx(styles['simulationPopup'], framelessPanels),
      'aria-label': intl.formatMessage(messages.previewSettings),
    }),
    [intl],
  )

  return (
    <Popover
      renderTrigger={
        <TriggerButton
          className={menuTriggerClassName(
            cx(styles['simulationTrigger'], props.className),
          )}
        />
      }
      triggerContent={
        <TriggerSummary {...props} variantLabel={variant.label} />
      }
      positionerProps={POSITIONER_PROPS}
      popupProps={popupProps}
    >
      <SimulationPanel {...props} variant={variant} />
    </Popover>
  )
}
