import type * as React from 'react'
import {
  type ReactNode,
  cloneElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { clsx } from 'clsx'

import styles from './styles.module.css'

type Option<Value> = {
  readonly value: Value
  readonly label: ReactNode
  readonly disabled?: boolean
}

type ExtractValue<T> = T extends Option<infer V> ? V : never

interface IndicatorPosition {
  left: number
  width: number
}

interface SegmentIndicatorProps {
  containerRef: React.RefObject<HTMLDivElement | null>
  activeSelector: string
  labelClassName: string
  /** Used to trigger recalculation when the active element changes */
  activeValue: unknown
}

/**
 * SegmentIndicator - Handles the sliding indicator positioning
 *
 * Uses ResizeObserver to track size changes and positions the indicator
 * without animation on initial mount for a smooth experience.
 */
function SegmentIndicator({
  containerRef,
  activeSelector,
  labelClassName,
  activeValue,
}: SegmentIndicatorProps) {
  const [position, setPosition] = useState<IndicatorPosition | null>(null)
  const [isInitialRender, setIsInitialRender] = useState(true)
  const indicatorRef = useRef<HTMLDivElement>(null)

  const calculatePosition = useCallback((): IndicatorPosition | null => {
    const container = containerRef.current
    if (!container) return null

    const activeButton = container.querySelector(
      activeSelector,
    ) as HTMLElement | null

    if (!activeButton) return null

    const label = activeButton.closest(
      `.${labelClassName}`,
    ) as HTMLElement | null
    if (!label) return null

    const containerRect = container.getBoundingClientRect()
    const labelRect = label.getBoundingClientRect()

    // Only return valid positions
    if (labelRect.width <= 0) return null

    return {
      left: labelRect.left - containerRect.left,
      width: labelRect.width,
    }
  }, [containerRef, activeSelector, labelClassName])

  // Calculate position synchronously on layout to prevent flash
  // activeValue is included to trigger recalculation when selection changes
  useIsoLayoutEffect(() => {
    const newPosition = calculatePosition()
    setPosition(newPosition)
  }, [calculatePosition, activeValue])

  // Mark initial render as complete after first paint
  useEffect(() => {
    if (position && isInitialRender) {
      // Use requestAnimationFrame to ensure the initial position is painted
      // before enabling transitions
      const frameId = requestAnimationFrame(() => {
        setIsInitialRender(false)
      })
      return () => cancelAnimationFrame(frameId)
    }
  }, [position, isInitialRender])

  // Set up ResizeObserver to track container and content size changes
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const resizeObserver = new ResizeObserver(() => {
      const newPosition = calculatePosition()
      setPosition(newPosition)
    })

    // Observe the container
    resizeObserver.observe(container)

    // Also observe all labels for individual size changes
    const labels = container.querySelectorAll(`.${labelClassName}`)
    labels.forEach((label) => void resizeObserver.observe(label))

    return () => resizeObserver.disconnect()
  }, [containerRef, labelClassName, calculatePosition])

  const indicatorStyle = useMemo(
    () =>
      position
        ? {
            left: position.left,
            width: position.width,
            transition: isInitialRender ? 'none' : undefined,
          }
        : undefined,
    [position, isInitialRender],
  )

  if (!position || position.width <= 0) {
    return null
  }

  return (
    <div
      ref={indicatorRef}
      className={styles['indicator']}
      aria-hidden="true"
      style={indicatorStyle}
    />
  )
}

interface Props<
  TOption extends Option<string | number>,
  Value = ExtractValue<TOption>,
> extends Omit<
  React.ComponentProps<typeof RadioGroup>,
  'value' | 'defaultValue' | 'onValueChange' | 'children'
> {
  options: readonly TOption[]
  value?: Value | null
  defaultValue?: Value
  renderLabelElement?: React.ReactElement<React.HTMLAttributes<HTMLElement>>
  onValueChange?: (value: Value) => void
}

export function RadioSegmentButtons<
  TOption extends Option<string | number>,
  Value extends ExtractValue<TOption> = ExtractValue<TOption>,
>({
  options,
  value: controlledValue,
  defaultValue,
  onValueChange,
  disabled,
  className,
  // oxlint-disable-next-line jsx_a11y/label-has-associated-control
  renderLabelElement = <label />,
  ...rest
}: Props<TOption, Value>) {
  const containerRef = useRef<HTMLDivElement>(null)

  // Internal state for uncontrolled mode
  const [internalValue, setInternalValue] = useState<Value | undefined>(
    defaultValue,
  )

  // Use controlled value if provided, otherwise use internal state
  const isControlled = controlledValue !== undefined
  const currentValue = isControlled ? controlledValue : internalValue

  const handleValueChange = useCallback(
    (newValue: unknown) => {
      const typedValue = newValue as Value

      // Always update internal state (for uncontrolled mode)
      if (!isControlled) {
        setInternalValue(typedValue)
      }

      // Call external handler if provided
      onValueChange?.(typedValue)
    },
    [isControlled, onValueChange],
  )

  const renderOptions = useCallback(
    (list: readonly TOption[]) => {
      return list.map((option) => {
        return cloneElement(renderLabelElement, {
          key: String(option.value),
          className: clsx(styles['label'], {
            [styles['disabled']!]: option.disabled || disabled || undefined,
          }),
          children: (
            <>
              <Radio.Root
                value={String(option.value)}
                disabled={option.disabled}
                className={styles['radio']}
                {...(disabled ? { tabIndex: -1 } : {})}
              >
                <Radio.Indicator className={styles['radioIndicator']} />
              </Radio.Root>
              <span className={styles['labelText']}>{option.label}</span>
            </>
          ),
        })
      })
    },
    [renderLabelElement, disabled],
  )

  return (
    <RadioGroup
      ref={containerRef}
      className={clsx(styles['root'], className)}
      value={
        isControlled
          ? controlledValue != null
            ? String(controlledValue)
            : ''
          : undefined
      }
      defaultValue={
        !isControlled && defaultValue !== undefined
          ? String(defaultValue)
          : undefined
      }
      onValueChange={handleValueChange}
      disabled={disabled}
      {...rest}
    >
      <SegmentIndicator
        containerRef={containerRef}
        activeSelector="[data-checked]"
        labelClassName={styles['label']!}
        activeValue={currentValue}
      />
      {renderOptions(options)}
    </RadioGroup>
  )
}
