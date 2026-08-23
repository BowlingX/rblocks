'use client'

import {
  type KeyboardEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useRef,
} from 'react'

import { cx } from 'cva'

import { truncate } from '#ui/shared/truncate.js'

import styles from './styles.module.css'

interface TreeItemRenameInputProps {
  /** Initial label shown when editing starts. */
  initialLabel: string
  /** Called on Enter or blur (only when the trimmed value differs). */
  onCommit: (newLabel: string) => void
  /** Called on Escape or after a commit. The host should clear `editingId`. */
  onCancel: () => void
  /** Accessible label, e.g. "Rename Hero". */
  ariaLabel: string
}

/**
 * Inline-rename input in place of the tree-item label; commits on Enter or
 * blur, cancels on Escape, and keeps key events from the tree's navigation.
 */
export function TreeItemRenameInput({
  initialLabel,
  onCommit,
  onCancel,
  ariaLabel,
}: TreeItemRenameInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const valueRef = useRef(initialLabel)
  const committedRef = useRef(false)

  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.focus()
    input.select()
  }, [])

  const commit = useCallback(() => {
    if (committedRef.current) return
    committedRef.current = true
    const next = valueRef.current.trim()
    if (next && next !== initialLabel) {
      onCommit(next)
    } else {
      onCancel()
    }
  }, [initialLabel, onCancel, onCommit])

  const cancel = useCallback(() => {
    if (committedRef.current) return
    committedRef.current = true
    onCancel()
  }, [onCancel])

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      event.stopPropagation()
      if (event.key === 'Enter') {
        event.preventDefault()
        commit()
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        cancel()
      }
    },
    [cancel, commit],
  )

  const handleBlur = useCallback(() => {
    commit()
  }, [commit])

  const handleChange = useCallback(
    (event: SyntheticEvent<HTMLInputElement>) => {
      valueRef.current = event.currentTarget.value
    },
    [],
  )

  const handleClick = useCallback(
    (event: SyntheticEvent<HTMLInputElement>) => event.stopPropagation(),
    [],
  )

  return (
    <input
      ref={inputRef}
      type="text"
      className={cx(styles['label'], truncate(), styles['renameInput'])}
      defaultValue={initialLabel}
      aria-label={ariaLabel}
      spellCheck={false}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      onClick={handleClick}
      onDoubleClick={handleClick}
    />
  )
}
