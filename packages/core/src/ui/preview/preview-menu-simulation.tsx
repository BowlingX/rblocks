'use client'

import { type ComponentProps, useMemo } from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { Field } from '#ui/form/field'
import {
  FIELD_ITEM_LABEL_ELEMENT,
  RadioSegmentButtons,
} from '#ui/form/radio-segment-buttons'
import { Panel, framelessPanels } from '#ui/panel'
import { Popover } from '#ui/popover'

import { MenuDateSimulation } from './preview-menu-date-simulation.js'
import { menuTriggerClassName } from './preview-menu-trigger.js'
import {
  type PreviewSource,
  type PreviewVariantItem,
  sourceLabel,
} from './preview-simulation-shared.js'
import { TriggerSummary } from './preview-simulation-trigger.js'
import { VariantField } from './preview-simulation-variant-field.js'
import { variantOption } from './preview-variant-option.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'

function TriggerButton(props: ComponentProps<'button'>) {
  return <button type="button" {...props} />
}

const POSITIONER_PROPS = { sideOffset: 8, align: 'end' as const }
const NO_HTML_FOR = { htmlFor: undefined }

function labelOf(items: PreviewVariantItem[], id: string | null) {
  return items.find((item) => item.id === id)?.label ?? null
}

export interface PreviewMenuSimulationProps {
  source: PreviewSource
  onSourceChange: (source: PreviewSource) => void
  items: PreviewVariantItem[]
  /** User-selected draft variant; shown while unlocked. */
  variantId: string | null
  /** Variant rendered while locked (date simulation or live source). */
  resolvedVariantId: string | null
  /** Variant the live site serves at the simulated date or now. */
  servingVariantId: string | null
  onSelectVariant: (id: string) => void
  date: string | null
  onDateChange: (next: string | null) => void
  className?: string
}

/**
 * Preview simulation popover: Draft/Live source, simulated date and variant
 * selection; a set date or the live source locks the select to the rendered variant.
 */
export function MenuSimulation({
  source,
  onSourceChange,
  items,
  variantId,
  resolvedVariantId,
  servingVariantId,
  onSelectVariant,
  date,
  onDateChange,
  className,
}: PreviewMenuSimulationProps) {
  const intl = useIntl()
  const locked = source === 'live' || date != null

  const sourceOptions = useMemo(
    () => [
      { value: 'draft' as const, label: sourceLabel(intl, 'draft') },
      { value: 'live' as const, label: sourceLabel(intl, 'live') },
    ],
    [intl],
  )

  const variantOptions = useMemo(
    () => items.map((item) => variantOption(intl, item)),
    [items, intl],
  )

  const popupProps = useMemo(
    () => ({
      className: cx(styles['simulationPopup'], framelessPanels),
      'aria-label': intl.formatMessage(messages.previewSettings),
    }),
    [intl],
  )

  const effectiveVariantId = locked ? resolvedVariantId : variantId
  const variantLabel = labelOf(items, effectiveVariantId)
  const servingLabel = labelOf(items, servingVariantId)

  return (
    <Popover
      renderTrigger={
        <TriggerButton className={menuTriggerClassName(className)} />
      }
      triggerContent={
        <TriggerSummary
          source={source}
          variantLabel={variantLabel}
          date={date}
        />
      }
      positionerProps={POSITIONER_PROPS}
      popupProps={popupProps}
    >
      <Panel.Root>
        <Panel.Header title={intl.formatMessage(messages.previewSettings)} />
        <Panel.Body gap="md">
          <Field
            label={intl.formatMessage(messages.source)}
            labelProps={NO_HTML_FOR}
          >
            <RadioSegmentButtons
              renderLabelElement={FIELD_ITEM_LABEL_ELEMENT}
              options={sourceOptions}
              value={source}
              onValueChange={onSourceChange}
            />
          </Field>
          <Field
            label={intl.formatMessage(messages.simulatedDate)}
            helperText={intl.formatMessage(messages.simulatedDateHelp)}
          >
            <MenuDateSimulation value={date} onChange={onDateChange} />
          </Field>
          {items.length >= 2 && (
            <VariantField
              options={variantOptions}
              value={effectiveVariantId}
              locked={locked}
              source={source}
              onSelect={onSelectVariant}
              renderedName={variantLabel}
              servingName={servingLabel}
            />
          )}
        </Panel.Body>
      </Panel.Root>
    </Popover>
  )
}
