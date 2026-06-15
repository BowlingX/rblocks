'use client'

import { type ComponentProps, useCallback, useRef, useState } from 'react'

import { Popover } from '@base-ui/react/popover'
import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { popupSurface } from '#ui/form/popup-surface.js'
import { usePortalContainer } from '#ui/theme'
import {
  Tree,
  type TreeNode,
  type TreeProps,
  useTreeCheckSelection,
} from '#ui/tree'

import { LeadingCheckbox } from './leading-checkbox.js'
import styles from './styles.module.css'
import { TreeSelectField } from './tree-select-trigger.js'
import { messages } from './tree-select.lang.js'
import { useSingleSelect } from './use-single-select.js'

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
  /** Selected node ids as a compact, top-most list */
  value?: string[]
  /** Initial selected node ids (uncontrolled, compact top-most) */
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
}

export type TreeSelectProps<TNode extends TreeNode = TreeNode> =
  | SingleTreeSelectProps<TNode>
  | MultiTreeSelectProps<TNode>

const NO_IDS: string[] = []

// Keep the popover on the top/bottom axis; never flip to left/right.
const COLLISION_AVOIDANCE = { fallbackAxisSide: 'none' } as const

/**
 * A dropdown that picks one node (single) or many nodes (multi) from a tree.
 * Built on `Popover` with the virtualized `Tree` in the popup. Multi-select
 * renders a checkbox per row (cascading parent → children) and returns a
 * compact, top-most id list.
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
  } = props

  const intl = useIntl()
  const portalContainer = usePortalContainer()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLDivElement>(null)

  const multiple = props.multiple === true
  const singleProps = props as SingleTreeSelectProps<TNode>
  const multiProps = props as MultiTreeSelectProps<TNode>

  const single = useSingleSelect(
    multiple,
    singleProps.value,
    singleProps.defaultValue,
    singleProps.onValueChange,
  )

  const selection = useTreeCheckSelection(
    dataSource,
    multiple
      ? {
          rootId,
          value: multiProps.value,
          defaultValue: multiProps.defaultValue,
          onValueChange: multiProps.onValueChange,
        }
      : { rootId },
  )

  const resolveLabel = useCallback(
    (nodeId: string) => {
      const node = dataSource.getNode(nodeId)
      return node ? getNodeLabel(node) : nodeId
    },
    [dataSource, getNodeLabel],
  )

  const placeholderText =
    placeholder ?? intl.formatMessage(messages.placeholder)
  const singleValue = single.value
  const singleLabel = singleValue === null ? null : resolveLabel(singleValue)

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (readOnly) return
      setOpen(next)
    },
    [readOnly],
  )

  const handleOpen = useCallback(() => {
    if (!readOnly) setOpen(true)
  }, [readOnly])

  const handleSingleSelect = useCallback(
    (nodeId: string | null) => {
      single.select(nodeId)
      setOpen(false)
    },
    [single],
  )

  const handleClear = useCallback(() => {
    if (multiple) {
      selection.clear()
    } else {
      single.select(null)
    }
  }, [multiple, selection, single])

  const renderNodeLeading = useCallback(
    (nodeId: string) => (
      <LeadingCheckbox
        nodeId={nodeId}
        label={resolveLabel(nodeId)}
        state={selection.getState(nodeId)}
        onToggle={selection.toggle}
      />
    ),
    [resolveLabel, selection],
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
        selectedIds={multiple ? selection.value : NO_IDS}
        singleLabel={singleLabel}
        resolveLabel={resolveLabel}
        onRemove={selection.toggle}
        onClear={handleClear}
        onOpen={handleOpen}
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
            <Tree
              dataSource={dataSource}
              rootId={rootId}
              getNodeLabel={getNodeLabel}
              getNodeIcon={getNodeIcon}
              showSearch={showSearch}
              defaultExpandedIds={defaultExpandedIds}
              {...(multiple
                ? { renderNodeLeading, onNodeActivate: selection.toggle }
                : {
                    selectedId: singleValue,
                    onSelectChange: handleSingleSelect,
                  })}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
