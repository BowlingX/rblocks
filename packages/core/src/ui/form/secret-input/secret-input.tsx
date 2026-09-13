'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { cx } from 'cva'
import { Eye, EyeOff, Pencil } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { Input, type InputProps } from '#ui/form/input'
import { IconButton } from '#ui/icon-button'

import { messages } from './secret-input.lang.js'
import styles from './styles.module.css'

export interface SecretInputProps extends Omit<
  InputProps,
  'type' | 'endAdornment'
> {
  /** A secret is already stored; the field shows that instead of an empty input until `Replace` is chosen. */
  isSet?: boolean
}

/** Password-style input with a reveal toggle and an optional "already set" state. */
export function SecretInput({
  isSet = false,
  disabled,
  className,
  clearable,
  onClear,
  ...rest
}: SecretInputProps) {
  const intl = useIntl()
  const inputRef = useRef<HTMLInputElement>(null)
  const [revealed, setRevealed] = useState(false)
  const [replacing, setReplacing] = useState(false)

  const toggle = useCallback(() => setRevealed((value) => !value), [])
  const replace = useCallback(() => setReplacing(true), [])

  useEffect(() => {
    if (replacing) inputRef.current?.focus()
  }, [replacing])

  if (isSet && !replacing) {
    return (
      <Input
        {...rest}
        type="text"
        readOnly
        className={cx(styles['stored'], className)}
        value={intl.formatMessage(messages.isSet)}
        disabled={disabled}
        endAction={
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            startIcon={<Pencil />}
            onClick={replace}
          >
            {intl.formatMessage(messages.replace)}
          </Button>
        }
      />
    )
  }

  return (
    <Input
      {...rest}
      ref={inputRef}
      className={className}
      clearable={clearable}
      onClear={onClear}
      disabled={disabled}
      type={revealed ? 'text' : 'password'}
      endAction={
        <IconButton
          variant="muted"
          size="sm"
          tabIndex={-1}
          disabled={disabled}
          aria-label={intl.formatMessage(
            revealed ? messages.hide : messages.reveal,
          )}
          onClick={toggle}
        >
          {revealed ? <EyeOff /> : <Eye />}
        </IconButton>
      }
    />
  )
}
