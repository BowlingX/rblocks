'use client'

import {
  type ChangeEvent,
  type KeyboardEvent,
  memo,
  useCallback,
  useEffect,
  useState,
} from 'react'

import { Search } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Input } from '#ui/form/input'

import styles from './styles.module.css'
import { useTreeActions, useTreeStore } from './tree-context.js'
import { messages } from './tree-search.lang.js'

interface TreeSearchProps {
  /** Placeholder text */
  placeholder?: string
  /** Debounce delay in milliseconds */
  debounceMs?: number
  /**
   * Forward navigation keys (ArrowUp/ArrowDown/Enter) to the tree so the user
   * can move and activate rows without leaving the search box (combobox style).
   */
  onNavigateKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
  /** Id of the tree this search controls (for `aria-controls`). */
  controlsId?: string
  /** DOM id of the currently focused tree row (for `aria-activedescendant`). */
  activeDescendantId?: string
}

export const TreeSearch = memo(function TreeSearch({
  placeholder,
  debounceMs = 150,
  onNavigateKeyDown,
  controlsId,
  activeDescendantId,
}: TreeSearchProps) {
  const intl = useIntl()
  const filterText = useTreeStore((s) => s.filterText)
  const { setFilterText } = useTreeActions()

  const [localValue, setLocalValue] = useState(filterText)

  useEffect(() => {
    setLocalValue(filterText)
  }, [filterText])

  useEffect(() => {
    const handler = setTimeout(() => {
      setFilterText(localValue)
    }, debounceMs)

    return () => clearTimeout(handler)
  }, [localValue, debounceMs, setFilterText])

  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setLocalValue(e.target.value)
  }, [])

  const handleClear = useCallback(() => {
    setLocalValue('')
    setFilterText('')
  }, [setFilterText])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      const isHorizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight'
      if (!isHorizontal || localValue === '') {
        onNavigateKeyDown?.(e)
      }
      if (e.key === 'Escape') {
        handleClear()
      }
    },
    [onNavigateKeyDown, handleClear, localValue],
  )

  const comboboxProps = controlsId
    ? ({
        role: 'combobox',
        'aria-expanded': true,
        'aria-controls': controlsId,
        'aria-activedescendant': activeDescendantId,
        'aria-autocomplete': 'list',
      } as const)
    : undefined

  return (
    <div className={styles['searchContainer']}>
      <Input
        type="text"
        placeholder={placeholder ?? intl.formatMessage(messages.search)}
        value={localValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        aria-label={intl.formatMessage(messages.searchTree)}
        startAdornment={<Search />}
        clearable
        onClear={handleClear}
        {...comboboxProps}
      />
    </div>
  )
})
