import * as React from 'react'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { ReactNode, useCallback, useRef, useState, useEffect, useLayoutEffect } from 'react'

import styles from './styles.module.css'

type Option<Value> = {
  value: Value
  label: ReactNode
  disabled?: boolean
}

interface Props<Value>
  extends Omit<
    React.ComponentProps<typeof RadioGroup>,
    'value' | 'defaultValue' | 'onValueChange' | 'children'
  > {
  options: Option<Value>[]
  value?: Value
  defaultValue?: Value
  onValueChange?: (value: Value) => void
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

export default function RadioSegmentButtons<Value extends string | number>({
  options,
  value: controlledValue,
  defaultValue,
  onValueChange,
  disabled,
  className,
  ...rest
}: Props<Value>) {
  const containerRef = useRef<HTMLDivElement>(null)

  // Internal state for uncontrolled mode
  const [internalValue, setInternalValue] = useState<Value | undefined>(defaultValue)

  // Use controlled value if provided, otherwise use internal state
  const isControlled = controlledValue !== undefined
  const currentValue = isControlled ? controlledValue : internalValue

  const handleValueChange = useCallback(
    (newValue: string | number) => {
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

  // Update CSS custom properties for indicator positioning
  const updateIndicatorPosition = useCallback(() => {
    if (!containerRef.current) return

    const container = containerRef.current
    const activeButton = container.querySelector(
      `[data-checked]`,
    ) as HTMLElement | null

    if (activeButton) {
      const label = activeButton.closest(`.${styles.label}`) as HTMLElement | null
      if (label) {
        const containerRect = container.getBoundingClientRect()
        const labelRect = label.getBoundingClientRect()

        container.style.setProperty(
          '--indicator-left',
          `${labelRect.left - containerRect.left}px`,
        )
        container.style.setProperty('--indicator-width', `${labelRect.width}px`)
        container.style.setProperty('--indicator-opacity', '1')
      }
    } else {
      container.style.setProperty('--indicator-opacity', '0')
    }
  }, [])

  // Update indicator position when value changes
  useIsomorphicLayoutEffect(() => {
    updateIndicatorPosition()
  }, [currentValue, updateIndicatorPosition])

  // Update on resize
  useEffect(() => {
    const handleResize = () => updateIndicatorPosition()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [updateIndicatorPosition])

  // Initial position update after mount (for SSR hydration)
  useEffect(() => {
    // Small delay to ensure DOM is fully rendered
    const timeoutId = requestAnimationFrame(updateIndicatorPosition)
    return () => cancelAnimationFrame(timeoutId)
  }, [updateIndicatorPosition])

  return (
    <RadioGroup
      ref={containerRef}
      className={`${styles.root} ${className ?? ''}`}
      value={isControlled ? String(controlledValue) : undefined}
      defaultValue={!isControlled && defaultValue !== undefined ? String(defaultValue) : undefined}
      onValueChange={handleValueChange}
      disabled={disabled}
      {...rest}
    >
      <div className={styles.indicator} aria-hidden="true" />
      {options.map((option) => (
        <label
          key={String(option.value)}
          className={styles.label}
          data-disabled={option.disabled || disabled || undefined}
        >
          <Radio.Root
            value={String(option.value)}
            disabled={option.disabled}
            className={styles.radio}
          >
            <Radio.Indicator className={styles.radioIndicator} />
          </Radio.Root>
          <span className={styles.labelText}>{option.label}</span>
        </label>
      ))}
    </RadioGroup>
  )
}
