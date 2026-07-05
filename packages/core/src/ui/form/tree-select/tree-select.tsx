'use client'

import { type ComponentProps, useCallback, useRef, useState } from 'react'

import { Field } from '@base-ui/react/field'
import { Popover } from '@base-ui/react/popover'
import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { popupSurface } from '#ui/form/popup-surface.js'
import { usePortalContainer } from '#ui/theme'
import { Tree, type TreeNode, type TreeProps } from '#ui/tree'

import { LeadingCheckbox } from './leading-checkbox.js'
import styles from './styles.module.css'
import { TreeSelectField } from './tree-select-trigger.js'
import { messages } from './tree-select.lang.js'
import { useTreeSelectState } from './use-tree-select-state.js'

interface TreeSelectBaseProps<TNode extends TreeNode> extends Pick<
  TreeProps<TNode>,
  | 'dataSource'
  | 'rootId'
  | 'getNodeLabel'
  | 'getNodeIcon'
  | 'showSearch'
  | 'defaultExpandedIds'
> {
  /** Placeholder shown in the trigger when nothing is selected */
  placeholder?: string
  disabled?: boolean
  readOnly?: boolean
  /** Show a clear button when there is a selection */
  clearable?: boolean
  /** Id forwarded to the trigger (for `Field` label association) */
  id?: string
  className?: string
  /** Pass-through props for the popover positioner */
  positionerProps?: ComponentProps<typeof Popover.Positioner>
  /** Restrict which nodes can be picked; unselectable rows render without a checkbox and ignore activation */
  isNodeSelectable?: (node: TNode) => boolean
  /** Label for a selected id that is missing from the data source (defaults to the raw id) */
  getMissingNodeLabel?: (nodeId: string) => string
}

interface SingleTreeSelectProps<
  TNode extends TreeNode,
> extends TreeSelectBaseProps<TNode> {
  multiple?: false
  /** Selected node id, or `null` */
  value?: string | null
  /** Initial selected node id (uncontrolled) */
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
}

interface MultiTreeSelectProps<
  TNode extends TreeNode,
> extends TreeSelectBaseProps<TNode> {
  multiple: true
  /**
   * `cascade` (default) checks whole subtrees and emits a compact, top-most id
   * list; `independent` toggles each node on its own and emits exactly the
   * checked ids — the right mode when values are persisted.
   */
  selectionMode?: 'cascade' | 'independent'
  /** Selected node ids (compact top-most in `cascade` mode, exact ids in `independent` mode) */
  value?: string[]
  /** Initial selected node ids (uncontrolled, same shape as `value`) */
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
}

export type TreeSelectProps<TNode extends TreeNode = TreeNode> =
  | SingleTreeSelectProps<TNode>
  | MultiTreeSelectProps<TNode>

// Keep the popover on the top/bottom axis; never flip to left/right.
const COLLISION_AVOIDANCE = { fallbackAxisSide: 'none' } as const

/**
 * A dropdown that picks one node (single) or many nodes (multi) from a tree.
 * Built on `Popover` with the virtualized `Tree` in the popup. Multi-select
 * renders a checkbox per row; `selectionMode` picks between cascading
 * subtree checks (compact, top-most value) and independent per-node toggles
 * (exact-id value).
 */
export function TreeSelect<TNode extends TreeNode = TreeNode>(
  props: TreeSelectProps<TNode>,
) {
  const {
    dataSource,
    rootId = 'root',
    getNodeLabel,
    getNodeIcon,
    placeholder,
    disabled,
    readOnly,
    clearable,
    showSearch = true,
    defaultExpandedIds,
    id,
    className,
    positionerProps,
    isNodeSelectable,
  } = props

  const intl = useIntl()
  const portalContainer = usePortalContainer()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLDivElement>(null)

  const {
    multiple,
    singleValue,
    singleLabel,
    selectedIds,
    resolveLabel,
    selectSingle,
    toggle,
    getState,
    clear,
  } = useTreeSelectState(props, rootId)

  const placeholderText =
    placeholder ?? intl.formatMessage(messages.placeholder)

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (readOnly) return
      setOpen(next)
    },
    [readOnly],
  )

  const isSelectable = useCallback(
    (nodeId: string) => {
      if (!isNodeSelectable) return true
      const node = dataSource.getNode(nodeId)
      return node !== null && isNodeSelectable(node)
    },
    [isNodeSelectable, dataSource],
  )

  const handleSingleSelect = useCallback(
    (nodeId: string | null) => {
      if (nodeId !== null && !isSelectable(nodeId)) return
      selectSingle(nodeId)
      setOpen(false)
    },
    [selectSingle, isSelectable],
  )

  const handleToggle = useCallback(
    (nodeId: string) => {
      if (!isSelectable(nodeId)) return
      toggle(nodeId)
    },
    [isSelectable, toggle],
  )

  const renderNodeLeading = useCallback(
    (nodeId: string) =>
      isSelectable(nodeId) ? (
        <LeadingCheckbox
          nodeId={nodeId}
          label={resolveLabel(nodeId)}
          state={getState(nodeId)}
          onToggle={toggle}
        />
      ) : null,
    [isSelectable, resolveLabel, getState, toggle],
  )

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <TreeSelectField
        multiple={multiple}
        id={id}
        placeholderText={placeholderText}
        removeLabel={intl.formatMessage(messages.remove)}
        clearLabel={intl.formatMessage(messages.clear)}
        toggleLabel={intl.formatMessage(messages.toggle)}
        clearable={clearable}
        disabled={disabled}
        readOnly={readOnly}
        selectedIds={selectedIds}
        singleLabel={singleLabel}
        resolveLabel={resolveLabel}
        onRemove={toggle}
        onClear={clear}
        className={className}
        triggerRef={triggerRef}
      />

      <Popover.Portal container={portalContainer}>
        <Popover.Positioner
          anchor={triggerRef}
          sideOffset={8}
          align="start"
          collisionAvoidance={COLLISION_AVOIDANCE}
          {...positionerProps}
          className={cx(styles['positioner'], positionerProps?.className)}
        >
          <Popover.Popup
            aria-label={placeholderText}
            className={popupSurface({ class: styles['popup'] })}
          >
            {/* A fresh Field.Root: a surrounding base-ui Field's label must not
                rename the portaled search input and row checkboxes. */}
            <Field.Root className={styles['fieldShield']}>
              <Tree
                dataSource={dataSource}
                rootId={rootId}
                getNodeLabel={getNodeLabel}
                getNodeIcon={getNodeIcon}
                showSearch={showSearch}
                defaultExpandedIds={defaultExpandedIds}
                canSelect={isNodeSelectable ? isSelectable : undefined}
                {...(multiple
                  ? { renderNodeLeading, onNodeActivate: handleToggle }
                  : {
                      selectedId: singleValue,
                      onSelectChange: handleSingleSelect,
                    })}
              />
            </Field.Root>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
