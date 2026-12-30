'use client'

import {
  type ReactElement,
  type Ref,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { Editor } from '@tiptap/core'

import { useIntl } from 'react-intl'

import type { AssetFieldValue } from '#fields/asset/types.js'
import type { TableSize } from '#tiptap/table'

import {
  type BlockItem,
  useBlockField,
  useBlockItemGroups,
} from '#tiptap/block-catalog'
import { type BlockField, insertBlock, type NewBlock } from '#tiptap/blocks'
import { useFocusText } from '#tiptap/use-focus-text.js'
import { Popover, type PopoverAnchor } from '#ui/popover'
import { PopoverStack, PopoverStackLayer } from '#ui/popover-stack'

import { type AssetRequest, BlockAssetDialog } from './block-asset-dialog.js'
import { BlockPicker } from './block-picker.js'
import { messages } from './block-picker.lang.js'
import styles from './block-picker.module.css'
import { TableSizePicker } from './table-size-picker.js'

const POSITIONER_PROPS = { side: 'bottom', align: 'start' } as const

interface AddBlockContentProps {
  field: BlockField
  onAdd: (block: NewBlock) => void
  onAsset: (kind: 'image' | 'video') => void
  inputRef: Ref<HTMLInputElement>
}

function AddBlockContent({
  field,
  onAdd,
  onAsset,
  inputRef,
}: AddBlockContentProps) {
  const intl = useIntl()
  const groups = useBlockItemGroups(field)
  const [picksSize, setPicksSize] = useState(false)
  const handlePick = useCallback(
    ({ kind }: BlockItem) => {
      if (kind === 'table') setPicksSize(true)
      else if (kind === 'image' || kind === 'video') onAsset(kind)
      else onAdd({ kind })
    },
    [onAdd, onAsset],
  )
  const handleSize = useCallback(
    (size: TableSize, header: boolean) =>
      onAdd({ kind: 'table', ...size, header }),
    [onAdd],
  )
  const showBlocks = useCallback(() => setPicksSize(false), [])
  return (
    <PopoverStack label={intl.formatMessage(messages.addBlock)}>
      <BlockPicker groups={groups} onPick={handlePick} inputRef={inputRef} />
      <PopoverStackLayer
        open={picksSize}
        label={intl.formatMessage(messages.table)}
        onBack={showBlocks}
      >
        <TableSizePicker onPick={handleSize} />
      </PopoverStackLayer>
    </PopoverStack>
  )
}

type Opener =
  /** What opens it by itself and it stands beside */
  | { anchor: PopoverAnchor; trigger?: never }
  | { trigger: ReactElement; anchor?: never }

type AddBlockPopoverProps = BlockField & {
  editor: Editor
  open: boolean
  onOpenChange: (open: boolean) => void
  isHidden?: boolean
  /** Where the block goes in the document; else after the selection's block */
  indexOf?: (editor: Editor) => number | null | undefined
} & Opener

/** Adds what was picked and closes; an asset is picked in the gallery first. */
function useBlockAdding(
  field: BlockField,
  {
    editor,
    indexOf,
    onOpenChange,
  }: Pick<AddBlockPopoverProps, 'editor' | 'indexOf' | 'onOpenChange'>,
) {
  const [request, setRequest] = useState<AssetRequest | null>(null)
  const add = useCallback(
    (block: NewBlock) => {
      onOpenChange(false)
      insertBlock(editor, field, block, indexOf?.(editor) ?? undefined)
      if (!editor.isDestroyed) editor.view.focus()
    },
    [editor, field, indexOf, onOpenChange],
  )
  const openGallery = useCallback(
    (kind: 'image' | 'video') => {
      onOpenChange(false)
      setRequest({ accept: [kind] })
    },
    [onOpenChange],
  )
  const addAsset = useCallback(
    ({ id, kind }: AssetFieldValue) => {
      if (kind !== 'other') add({ kind, id })
    },
    [add],
  )
  return { request, add, openGallery, addAsset }
}

/** Adds a block of a chosen kind, a table in a chosen size. */
export function AddBlockPopover(props: AddBlockPopoverProps) {
  const { editor, open, onOpenChange, isHidden, anchor, trigger } = props
  const intl = useIntl()
  const inputRef = useRef<HTMLInputElement>(null)
  const label = intl.formatMessage(messages.addBlock)
  const field = useBlockField(props)
  const { request, add, openGallery, addAsset } = useBlockAdding(field, props)

  const focusText = useFocusText(editor)
  const popupProps = useMemo(
    () => ({
      className: styles['popup'],
      'aria-label': label,
      initialFocus: inputRef,
      finalFocus: focusText,
    }),
    [label, focusText],
  )
  const opener = trigger
    ? { renderTrigger: trigger, tooltip: label }
    : { anchor: anchor ?? null }
  return (
    <>
      <Popover
        open={open}
        onOpenChange={onOpenChange}
        isHidden={isHidden}
        positionerProps={POSITIONER_PROPS}
        popupProps={popupProps}
        {...opener}
      >
        <AddBlockContent
          field={field}
          onAdd={add}
          onAsset={openGallery}
          inputRef={inputRef}
        />
      </Popover>
      {request && (
        <BlockAssetDialog editor={editor} request={request} onPick={addAsset} />
      )}
    </>
  )
}
