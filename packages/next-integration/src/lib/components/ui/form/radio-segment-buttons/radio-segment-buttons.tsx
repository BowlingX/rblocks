import * as React from 'react'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { ReactNode, useCallback, useId, useRef, useState, useEffect } from 'react'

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

export default function RadioSegmentButtons<Value extends string | number>({
  options,
  value,
  defaultValue,
  onValueChange,
  disabled,
  className,
  ...rest
}: Props<Value>) {
  const groupId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const [indicatorStyle, setIndicatorStyle] = useState<React.CSSProperties>({})

  // Track the current value for indicator positioning
  const currentValue = value ?? defaultValue

  const updateIndicatorPosition = useCallback(() => {
    if (!containerRef.current || currentValue === undefined) {
      setIndicatorStyle({ opacity: 0 })
      return
    }

    const container = containerRef.current
    const activeButton = container.querySelector(
      `[data-value="${currentValue}"]`,
    ) as HTMLElement | null

    if (activeButton) {
      const containerRect = container.getBoundingClientRect()
      const buttonRect = activeButton.getBoundingClientRect()

      setIndicatorStyle({
        opacity: 1,
        width: buttonRect.width,
        transform: `translateX(${buttonRect.left - containerRect.left}px)`,
      })
    }
  }, [currentValue])

  // Update indicator position when value changes or on mount
  useEffect(() => {
    updateIndicatorPosition()
  }, [updateIndicatorPosition])

  // Also update on resize
  useEffect(() => {
    const handleResize = () => updateIndicatorPosition()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [updateIndicatorPosition])

  const handleValueChange = useCallback(
    (newValue: string | number) => {
      onValueChange?.(newValue as Value)
    },
    [onValueChange],
  )

  return (
    <RadioGroup
      ref={containerRef}
      className={`${styles.root} ${className ?? ''}`}
      value={value !== undefined ? String(value) : undefined}
      defaultValue={defaultValue !== undefined ? String(defaultValue) : undefined}
      onValueChange={handleValueChange}
      disabled={disabled}
      {...rest}
    >
      <div className={styles.indicator} style={indicatorStyle} aria-hidden="true" />
      {options.map((option) => (
        <label
          key={String(option.value)}
          className={styles.label}
          data-value={option.value}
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
