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

function shownVariant(props: PreviewMenuSimulationProps) {
  const locked = props.source === 'live' || props.date != null
  const id = locked ? props.resolvedVariantId : props.variantId
  return { locked, id, label: labelOf(props.items, id) }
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

function SimulationPanel({
  variant,
  ...props
}: PreviewMenuSimulationProps & { variant: ReturnType<typeof shownVariant> }) {
  const { items, source } = props
  const intl = useIntl()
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

  return (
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
            onValueChange={props.onSourceChange}
          />
        </Field>
        <Field
          label={intl.formatMessage(messages.simulatedDate)}
          helperText={intl.formatMessage(messages.simulatedDateHelp)}
        >
          <MenuDateSimulation
            value={props.date}
            onChange={props.onDateChange}
          />
        </Field>
        {items.length >= 2 && (
          <VariantField
            options={variantOptions}
            value={variant.id}
            locked={variant.locked}
            source={source}
            onSelect={props.onSelectVariant}
            renderedName={variant.label}
            servingName={labelOf(items, props.servingVariantId)}
          />
        )}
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
        <TriggerButton className={menuTriggerClassName(props.className)} />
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
