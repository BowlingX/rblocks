'use client'

import {
  type ComponentProps,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { Editor } from '@tiptap/core'

import { BubbleMenu } from '@tiptap/react/menus'
import { cx } from 'cva'
import { useIntl } from 'react-intl'

import type { AssetFieldValue } from '#fields/asset/types.js'

import {
  type BlockItem,
  type BlockItemGroup,
  useBlockItemGroups,
  useBlockOptions,
} from '#tiptap/block-catalog'
import {
  type AssetRequest,
  BlockAssetDialog,
} from '#tiptap/block-picker/block-asset-dialog.jsx'
import { type BlockField, insertBlock, startBlock } from '#tiptap/blocks'
import { menuReference, type ProjectRect, rangeRect } from '#tiptap/bubble-menu'
import bubbleStyles from '#tiptap/bubble-menu/styles.module.css'

import { messages } from './richtext-slash-menu.lang.js'
import styles from './richtext-slash-menu.module.css'
import { SlashMenuPopup } from './slash-menu-popup.js'
import {
  type SlashKeyHandler,
  type SlashRange,
  type SlashTriggerState,
  dispatchSlashMenuMeta,
  isSlashActive,
} from './slash-trigger.js'
import { useSlashMenuKeyboard } from './use-slash-menu-keyboard.js'
import { useSlashMenuPlacement } from './use-slash-menu-placement.js'
import { useSlashTrigger } from './use-slash-trigger.js'

type ReactBubbleMenuProps = ComponentProps<typeof BubbleMenu>

/** The table a slash adds at once; its controls take it from there. */
const SLASH_TABLE = {
  kind: 'table',
  rows: 3,
  columns: 3,
  header: true,
} as const

interface UseSlashMenuSessionParams {
  editor: Editor | null
  pluginKey: string
  enabled: boolean
  groups: readonly BlockItemGroup[]
  onExecute: (item: BlockItem, range: SlashRange) => void
}

function sessionOf(state: SlashTriggerState | null) {
  const range = state?.range ?? null
  return { range, query: range?.query ?? null }
}

function useSlashMenuTrigger(
  editor: Editor | null,
  pluginKey: string,
  enabled: boolean,
) {
  const dismiss = useCallback(
    () => dispatchSlashMenuMeta(editor, pluginKey, 'hide'),
    [editor, pluginKey],
  )

  const hint = useIntl().formatMessage(messages.typeToSearch)
  const keyHandlerRef = useRef<SlashKeyHandler | null>(null)
  const getHandler = useCallback(() => keyHandlerRef.current, [])

  const { trigger, state } = useSlashTrigger({
    editor,
    menuKey: pluginKey,
    enabled,
    getHandler,
    hint,
  })

  const shouldShow = useCallback<
    NonNullable<ReactBubbleMenuProps['shouldShow']>
  >(
    ({ editor: menuEditor, view, state: editorState }) =>
      view.hasFocus() &&
      menuEditor.isEditable &&
      isSlashActive(trigger.key.getState(editorState)),
    [trigger],
  )

  const slashRect = useCallback(() => {
    const range = editor && trigger.key.getState(editor.state)?.range
    return range ? rangeRect(editor.view, range.from) : new DOMRect()
  }, [editor, trigger])

  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!editor) return
    const onBlur = ({ event }: { event: FocusEvent }) => {
      const isOpen =
        !editor.isDestroyed && isSlashActive(trigger.key.getState(editor.state))
      const next = event.relatedTarget as Node | null
      if (isOpen && !menuRef.current?.contains(next)) dismiss()
    }
    editor.on('blur', onBlur)
    return () => {
      editor.off('blur', onBlur)
    }
  }, [editor, trigger, dismiss])

  return { keyHandlerRef, menuRef, state, dismiss, shouldShow, slashRect }
}

function useSlashMenuSession({
  editor,
  pluginKey,
  enabled,
  groups,
  onExecute,
}: UseSlashMenuSessionParams) {
  const { keyHandlerRef, state, ...menu } = useSlashMenuTrigger(
    editor,
    pluginKey,
    enabled,
  )
  const { dismiss } = menu
  const active = isSlashActive(state)
  const { range, query } = sessionOf(state)

  const { sections, count, activeIndex, highlightAt, handleKey } =
    useBlockOptions(groups, query, `${range?.from}:${query}`)
  useSlashMenuKeyboard({
    handlerRef: keyHandlerRef,
    active,
    count,
    query,
    handleKey,
    onExecute,
    onDismiss: dismiss,
  })

  // Re-anchor after React committed the list content: the bubble menu
  // measures the popup synchronously on show, before this render flushed.
  useEffect(() => {
    if (active) dispatchSlashMenuMeta(editor, pluginKey, 'updatePosition')
  }, [active, count, editor, pluginKey])

  const onSelect = useCallback(
    (item: BlockItem) => {
      if (range) onExecute(item, range)
    },
    [range, onExecute],
  )

  return {
    ...menu,
    listbox: {
      sections,
      activeIndex,
      active,
      onHighlight: highlightAt,
      onSelect,
    },
  }
}

function useBlockRunner(editor: Editor | null, field: BlockField) {
  const [dialogRequest, setDialogRequest] = useState<AssetRequest | null>(null)

  const run = useCallback(
    ({ kind }: BlockItem, range: SlashRange) => {
      if (!editor) return
      editor
        .chain()
        .focus()
        .deleteRange({ from: range.from, to: range.to })
        .run()
      if (kind === 'image' || kind === 'video') {
        setDialogRequest({ accept: [kind] })
      } else if (kind === 'table') insertBlock(editor, field, SLASH_TABLE)
      else startBlock(editor, field, kind)
    },
    [editor, field],
  )

  const addAsset = useCallback(
    ({ id, kind }: AssetFieldValue) => {
      if (kind === 'other') return
      insertBlock(editor, field, { kind, id })
      if (editor && !editor.isDestroyed) editor.view.focus()
    },
    [editor, field],
  )

  return { dialogRequest, run, addAsset }
}

interface RichtextSlashMenuProps extends BlockField {
  editor: Editor | null
  /** Unique per mount and distinct from the bubble menu's plugin key. */
  pluginKey: string
  /** Portal target; pass `usePortalContainer()` so the menu inherits the theme scope. */
  appendTo?: ReactBubbleMenuProps['appendTo'] | null
  /** For an editor in another document than the menu. */
  projectRect?: ProjectRect
  /** Hides the menu while the canvas transforms. */
  hidden?: boolean
  /** Current canvas zoom; scales the gap between the menu and the caret. */
  getReferenceScale?: () => number
}

export function RichtextSlashMenu({
  editor,
  singleBlock,
  features,
  assets,
  tables,
  pluginKey,
  appendTo,
  hidden,
  projectRect,
  getReferenceScale,
}: RichtextSlashMenuProps) {
  const listboxId = useId()
  const field = useMemo(
    () => ({ singleBlock, features, assets, tables }),
    [singleBlock, features, assets, tables],
  )
  const groups = useBlockItemGroups(field)
  const enabled = groups.length > 0

  const { dialogRequest, run, addAsset } = useBlockRunner(editor, field)
  const { menuRef, shouldShow, dismiss, slashRect, listbox } =
    useSlashMenuSession({
      editor,
      pluginKey,
      enabled,
      groups,
      onExecute: run,
    })
  const { positioned, options } = useSlashMenuPlacement(
    editor,
    listbox.active,
    getReferenceScale,
  )
  const getReferencedVirtualElement = useCallback(
    () => menuReference(slashRect, projectRect),
    [slashRect, projectRect],
  )

  if (!editor || !enabled) return null

  return (
    <>
      <BubbleMenu
        ref={menuRef}
        editor={editor}
        getReferencedVirtualElement={getReferencedVirtualElement}
        appendTo={appendTo ?? undefined}
        shouldShow={shouldShow}
        pluginKey={pluginKey}
        options={options}
        className={cx(
          styles['menu'],
          !positioned && styles['unpositioned'],
          hidden && bubbleStyles['hidden'],
        )}
      >
        {listbox.active && (
          <SlashMenuPopup
            listboxId={listboxId}
            onClose={dismiss}
            {...listbox}
          />
        )}
      </BubbleMenu>
      {dialogRequest && (
        <BlockAssetDialog
          editor={editor}
          request={dialogRequest}
          onPick={addAsset}
        />
      )}
    </>
  )
}
