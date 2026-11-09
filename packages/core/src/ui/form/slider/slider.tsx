'use client'

import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from 'react'

import { Slider as BaseSlider } from '@base-ui/react/slider'
import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { FieldClearButton } from '#ui/form/field-clear-button.jsx'

import styles from './styles.module.css'

export interface SliderProps {
  /** Id of the root, which focus navigation targets */
  id?: string
  /** The current value; `null` draws the thumb at `min` and shows no value */
  value: number | null
  min: number
  max: number
  step: number
  /** Short unit suffix rendered after the value (e.g. "%", "px") */
  unit?: ReactNode
  /** Text in place of the value while it is `null` */
  placeholder?: string
  disabled?: boolean
  readOnly?: boolean
  /** Shows a clear button while there is a value */
  clearable?: boolean
  /** Called once per keyboard step and once when a drag ends */
  onValueChange: (value: number) => void
  onClear?: () => void
  onFocus?: () => void
  onBlur?: () => void
  className?: string
}

const MAX_FRACTION_DIGITS = 4

/** Shows as many fraction digits as `step` has, in a box wide enough for either bound. */
function useStepFormat(min: number, max: number, step: number) {
  const intl = useIntl()
  return useMemo(() => {
    const [, fraction = ''] = String(step).split('.')
    const digits = Math.min(fraction.length, MAX_FRACTION_DIGITS)
    const format = {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }
    const chars = Math.max(
      intl.formatNumber(min, format).length,
      intl.formatNumber(max, format).length,
    )
    return {
      format,
      locale: intl.locale,
      width: { '--slider-value-chars': chars } as CSSProperties,
    }
  }, [intl, min, max, step])
}

/** The value under the pointer while a drag is in progress; a new `value` replaces it. */
function useDraft(value: number | null) {
  const [draft, setDraft] = useState<number | null>(null)
  const [source, setSource] = useState(value)
  if (source !== value) {
    setSource(value)
    setDraft(null)
  }
  return [draft ?? value, setDraft] as const
}

/** A track between `min` and `max` with the value and its unit beside it. */
export function Slider({
  id,
  value,
  min,
  max,
  step,
  disabled,
  readOnly,
  onValueChange,
  className,
  ...parts
}: SliderProps) {
  const { format, locale, width } = useStepFormat(min, max, step)
  const [shown, setDraft] = useDraft(value)
  const commit = useCallback(
    (next: number) => onValueChange(next),
    [onValueChange],
  )
  return (
    <BaseSlider.Root
      id={id}
      className={cx(styles['root'], className)}
      style={width}
      data-empty={shown === null || undefined}
      data-readonly={readOnly || undefined}
      value={shown ?? min}
      min={min}
      max={max}
      step={step}
      format={format}
      locale={locale}
      disabled={disabled || readOnly}
      onValueChange={setDraft}
      onValueCommitted={commit}
    >
      <SliderTrack onFocus={parts.onFocus} onBlur={parts.onBlur} />
      <SliderReadout
        empty={shown === null}
        placeholder={parts.placeholder}
        unit={parts.unit}
      />
      {parts.clearable && value !== null && !readOnly && (
        <FieldClearButton
          className={styles['clear']}
          onClear={parts.onClear}
          disabled={disabled}
        />
      )}
    </BaseSlider.Root>
  )
}

function SliderTrack({
  onFocus,
  onBlur,
}: Pick<SliderProps, 'onFocus' | 'onBlur'>) {
  return (
    <BaseSlider.Control className={styles['control']}>
      <BaseSlider.Track className={styles['track']}>
        <BaseSlider.Indicator className={styles['indicator']} />
        <BaseSlider.Thumb
          className={styles['thumb']}
          onFocus={onFocus}
          onBlur={onBlur}
        />
      </BaseSlider.Track>
    </BaseSlider.Control>
  )
}

function SliderReadout({
  empty,
  placeholder,
  unit,
}: Pick<SliderProps, 'placeholder' | 'unit'> & { empty: boolean }) {
  return (
    <BaseSlider.Value className={styles['value']}>
      {([text]) =>
        empty ? (
          placeholder
        ) : (
          <>
            {text}
            {unit != null && <span className={styles['unit']}>{unit}</span>}
          </>
        )
      }
    </BaseSlider.Value>
  )
}
