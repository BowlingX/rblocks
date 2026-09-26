'use client'

import { type ReactNode, useCallback, useMemo, useRef } from 'react'

import { Input as BaseInput } from '@base-ui/react/input'
import { cx } from 'cva'
import { X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { fieldSurface, fieldText } from '#ui/form/field-surface.js'
import { setNativeInputValue } from '#ui/form/set-native-input-value.js'
import { IconButton } from '#ui/icon-button'
import { mergeRefs } from '#utils/merge-refs.js'

import { messages } from './input.lang.js'
import styles from './styles.module.css'

export interface InputProps extends BaseInput.Props {
  /** Element to display before the input (e.g., search icon) */
  startAdornment?: ReactNode
  /** Element to display after the input (e.g., validation icon) */
  endAdornment?: ReactNode
  /** Interactive control at the trailing edge, aligned like the clear button (e.g. copy, reveal) */
  endAction?: ReactNode
  /** Show a clear button when the input has a value */
  clearable?: boolean
  /** Callback when clear button is clicked */
  onClear?: () => void
  /** Wrapper class name for the container */
  wrapperClassName?: string
  /** Monospaced text, for ids, keys or JSON */
  mono?: boolean
}

function AdornmentSlot({
  className,
  children,
}: {
  className: string | undefined
  children: ReactNode
}) {
  return children ? <div className={className}>{children}</div> : null
}

export function Input({
  className,
  wrapperClassName,
  startAdornment,
  endAdornment,
  endAction,
  clearable,
  onClear,
  mono,
  value,
  defaultValue,
  ref,
  ...rest
}: InputProps) {
  const intl = useIntl()
  const inputRef = useRef<HTMLInputElement>(null)
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref])

  const handleClear = useCallback(() => {
    if (inputRef.current) {
      if (value === undefined) {
        setNativeInputValue(inputRef.current, '')
      }
      inputRef.current.focus()
    }
    onClear?.()
  }, [onClear, value])

  const hasValue = value === undefined ? Boolean(defaultValue) : Boolean(value)
  const showClear = clearable && hasValue
  const hasEndAdornment = Boolean(endAdornment || endAction || showClear)
  const input = (
    <BaseInput
      ref={mergedRef}
      className={cx(
        fieldSurface(),
        fieldText(),
        styles['input'],
        mono && styles['mono'],
        startAdornment && styles['inputWithStartAdornment'],
        hasEndAdornment && styles['inputWithEndAdornment'],
        className,
      )}
      value={value}
      defaultValue={defaultValue}
      {...rest}
    />
  )

  if (!startAdornment && !hasEndAdornment && !clearable) return input

  return (
    <div
      className={cx(styles['inputWrapper'], wrapperClassName)}
      data-has-start-adornment={startAdornment ? '' : undefined}
      data-has-end-adornment={hasEndAdornment ? '' : undefined}
    >
      <AdornmentSlot className={styles['startAdornment']}>
        {startAdornment}
      </AdornmentSlot>
      {input}
      {showClear && (
        <IconButton
          className={styles['clearButton']}
          onClick={handleClear}
          aria-label={intl.formatMessage(messages.clear)}
          tabIndex={-1}
          variant="muted"
          size="sm"
        >
          <X />
        </IconButton>
      )}
      <AdornmentSlot className={styles['endAdornment']}>
        {endAdornment}
      </AdornmentSlot>
      <AdornmentSlot className={styles['endAction']}>{endAction}</AdornmentSlot>
    </div>
  )
}
