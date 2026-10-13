'use client'

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useMemo,
  useRef,
} from 'react'

import { Input as BaseInput } from '@base-ui/react/input'
import { cx } from 'cva'

import { FieldClearButton } from '#ui/form/field-clear-button.jsx'
import { fieldSurface, fieldText } from '#ui/form/field-surface.js'
import { setNativeInputValue } from '#ui/form/set-native-input-value.js'
import { mergeRefs } from '#utils/merge-refs.js'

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

interface ClearButtonProps {
  inputRef: RefObject<HTMLInputElement | null>
  controlled: boolean
  onClear: (() => void) | undefined
}

function ClearButton({ inputRef, controlled, onClear }: ClearButtonProps) {
  const handleClear = useCallback(() => {
    const input = inputRef.current
    if (input && !controlled) setNativeInputValue(input, '')
    input?.focus()
    onClear?.()
  }, [inputRef, controlled, onClear])
  return (
    <FieldClearButton className={styles['clearButton']} onClear={handleClear} />
  )
}

type InputClassOptions = Pick<
  InputProps,
  'mono' | 'startAdornment' | 'className'
>

function inputClassName(
  { mono, startAdornment, className }: InputClassOptions,
  hasEndAdornment: boolean,
) {
  return cx(
    fieldSurface(),
    fieldText(),
    styles['input'],
    mono && styles['mono'],
    startAdornment && styles['inputWithStartAdornment'],
    hasEndAdornment && styles['inputWithEndAdornment'],
    className,
  )
}

function showsClear(
  clearable: boolean | undefined,
  value: unknown,
  defaultValue: unknown,
) {
  return Boolean(clearable && (value === undefined ? defaultValue : value))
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
  const inputRef = useRef<HTMLInputElement>(null)
  const mergedRef = useMemo(() => mergeRefs(inputRef, ref), [ref])
  const showClear = showsClear(clearable, value, defaultValue)
  const hasEndAdornment = Boolean(endAdornment || endAction || showClear)
  const input = (
    <BaseInput
      ref={mergedRef}
      className={inputClassName(
        { mono, startAdornment, className },
        hasEndAdornment,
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
        <ClearButton
          inputRef={inputRef}
          controlled={value !== undefined}
          onClear={onClear}
        />
      )}
      <AdornmentSlot className={styles['endAdornment']}>
        {endAdornment}
      </AdornmentSlot>
      <AdornmentSlot className={styles['endAction']}>{endAction}</AdornmentSlot>
    </div>
  )
}
