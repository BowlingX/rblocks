'use client'

import {
  type ChangeEvent,
  type KeyboardEvent,
  type Ref,
  useCallback,
  useId,
  useState,
} from 'react'

import { Search } from 'lucide-react'
import { useIntl } from 'react-intl'

import {
  type BlockItem,
  type BlockItemGroup,
  BlockListbox,
  blockOptionId,
  useBlockOptions,
} from '#tiptap/block-catalog'
import { Input } from '#ui/form/input'
import { comboboxProps } from '#ui/shared/combobox-props.js'

import { messages } from './block-picker.lang.js'
import styles from './block-picker.module.css'

interface BlockPickerProps {
  groups: readonly BlockItemGroup[]
  onPick: (item: BlockItem) => void
  /** The search field, which takes the keys of the list too */
  inputRef?: Ref<HTMLInputElement>
}

/** The blocks to choose from below a search field. */
export function BlockPicker({ groups, onPick, inputRef }: BlockPickerProps) {
  const intl = useIntl()
  const listboxId = useId()
  const [query, setQuery] = useState('')
  const { sections, count, activeIndex, highlightAt, handleKey } =
    useBlockOptions(groups, query.trim(), query)

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value),
    [],
  )
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (handleKey(event.key, onPick)) event.preventDefault()
    },
    [handleKey, onPick],
  )

  const label = intl.formatMessage(messages.addBlock)
  return (
    <div className={styles['picker']}>
      <Input
        ref={inputRef}
        aria-label={label}
        {...comboboxProps(
          listboxId,
          count > 0 ? blockOptionId(listboxId, activeIndex) : undefined,
        )}
        placeholder={label}
        value={query}
        startAdornment={<Search />}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
      />
      <BlockListbox
        listboxId={listboxId}
        label={label}
        emptyLabel={intl.formatMessage(messages.noBlocks)}
        sections={sections}
        activeIndex={activeIndex}
        active
        onHighlight={highlightAt}
        onSelect={onPick}
      />
    </div>
  )
}
