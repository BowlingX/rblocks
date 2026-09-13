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
}

export function Input({
  className,
  wrapperClassName,
  startAdornment,
  endAdornment,
  endAction,
  clearable,
  onClear,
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

  if (!startAdornment && !endAdornment && !endAction && !clearable) {
    return (
      <BaseInput
        ref={mergedRef}
        className={cx(fieldSurface(), fieldText(), styles['input'], className)}
        value={value}
        defaultValue={defaultValue}
        {...rest}
      />
    )
  }

  return (
    <div
      className={cx(styles['inputWrapper'], wrapperClassName)}
      data-has-start-adornment={startAdornment ? '' : undefined}
      data-has-end-adornment={
        endAdornment || endAction || showClear ? '' : undefined
      }
    >
      {startAdornment && (
        <div className={styles['startAdornment']}>{startAdornment}</div>
      )}
      <BaseInput
        ref={mergedRef}
        className={cx(
          fieldSurface(),
          fieldText(),
          styles['input'],
          startAdornment && styles['inputWithStartAdornment'],
          (endAdornment || endAction || showClear) &&
            styles['inputWithEndAdornment'],
          className,
        )}
        value={value}
        defaultValue={defaultValue}
        {...rest}
      />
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
      {endAdornment && (
        <div className={styles['endAdornment']}>{endAdornment}</div>
      )}
      {endAction && <div className={styles['endAction']}>{endAction}</div>}
    </div>
  )
}
