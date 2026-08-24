'use client'

import { type ComponentProps, useCallback, useId, useMemo } from 'react'

import { cx } from 'cva'
import { CalendarClock, ChevronDown } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import { Badge } from '#ui/badge'
import { Field } from '#ui/form/field'
import {
  FIELD_ITEM_LABEL_ELEMENT,
  RadioSegmentButtons,
} from '#ui/form/radio-segment-buttons'
import { Select, type SelectOption } from '#ui/form/select'
import { Panel, framelessPanels } from '#ui/panel'
import { Popover } from '#ui/popover'
import { Text } from '#ui/text'
import { Tooltip } from '#ui/tooltip'
import { VisuallyHidden } from '#ui/visually-hidden'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import { menuTriggerClassName } from './preview-checkable-menu-item.js'
import { MenuDateSimulation } from './preview-menu-date-simulation.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'

export type PreviewSource = 'draft' | 'live'

export interface PreviewVariantItem {
  id: string
  label: string
  /** Formatted schedule range rendered as the option description. */
  schedule?: string
  /** Marks the variant that serves at the simulated date. */
  activeAtDate?: boolean
}

function TriggerButton(props: ComponentProps<'button'>) {
  return <button type="button" {...props} />
}

const POSITIONER_PROPS = { sideOffset: 8, align: 'end' as const }
const NO_HTML_FOR = { htmlFor: undefined }

const DATE_TOOLTIP_TRIGGER_PROPS = { render: <span /> }

function sourceLabel(intl: IntlShape, source: PreviewSource) {
  return intl.formatMessage(
    source === 'live' ? messages.sourceLive : messages.sourceDraft,
  )
}

function DateIndicator({ date }: { date: string }) {
  const intl = useIntl()
  return (
    <Tooltip
      trigger={
        <>
          <CalendarClock
            aria-hidden
            className={cx(styles['deviceIcon'], styles['triggerDateIcon'])}
          />
          <VisuallyHidden>
            {intl.formatMessage(messages.dateSimulationActive)}
          </VisuallyHidden>
        </>
      }
      triggerProps={DATE_TOOLTIP_TRIGGER_PROPS}
    >
      {intl.formatDate(date, DATETIME_DISPLAY_FORMAT)}
    </Tooltip>
  )
}

function TriggerSummary({
  source,
  variantLabel,
  date,
}: {
  source: PreviewSource
  variantLabel: string | null
  date: string | null
}) {
  const intl = useIntl()
  return (
    <>
      <VisuallyHidden>
        {intl.formatMessage(messages.previewSettings)}:
      </VisuallyHidden>
      {sourceLabel(intl, source)}
      {variantLabel != null && (
        <span className={styles['triggerVariant']}>{variantLabel}</span>
      )}
      {date != null && <DateIndicator date={date} />}
      <ChevronDown aria-hidden className={styles['deviceIcon']} />
    </>
  )
}

function labelOf(items: PreviewVariantItem[], id: string | null) {
  return items.find((item) => item.id === id)?.label ?? null
}

function variantOption(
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

function VariantField({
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
