'use client'

import {
  type ComponentProps,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Field } from '@base-ui/react/field'
import { Popover } from '@base-ui/react/popover'
import { useMergedRefs } from '@base-ui/utils/useMergedRefs'
import { cx } from 'cva'
import { useIntl } from 'react-intl'

import {
  SyntheticInputControl,
  type SyntheticInputControlRenderProps,
  useFieldFocus,
} from '#ui/form/field'
import { popupSurface } from '#ui/form/popup-surface.js'
import { Text } from '#ui/text'
import { usePortalContainer } from '#ui/theme'
import {
  Tree,
  type TreeDataSource,
  type TreeNode,
  type TreeProps,
} from '#ui/tree'

import styles from './styles.module.css'
import { TreeSelectField } from './tree-select-trigger.js'
import { messages } from './tree-select.lang.js'
import { useTreeSelectRows } from './use-tree-select-rows.js'
import { useTreeSelectState } from './use-tree-select-state.js'

interface TreeSelectBaseProps<TNode extends TreeNode> extends Pick<
  TreeProps<TNode>,
  | 'dataSource'
  | 'rootId'
  | 'getNodeLabel'
  | 'getNodeIcon'
  | 'getNodeDescription'
  | 'showSearch'
  | 'defaultExpandedIds'
> {
  /** Placeholder shown in the trigger when nothing is selected */
  placeholder?: string
  disabled?: boolean
  /** Locks the value; the popup can still be opened and browsed */
  readOnly?: boolean
  /** Show a clear button when there is a selection */
  clearable?: boolean
  /** Id of the focusable trigger; defaults to the surrounding `Field`'s control id */
  id?: string
  className?: string
  /** Pass-through props for the popover positioner */
  positionerProps?: Omit<
    ComponentProps<typeof Popover.Positioner>,
    'onFocus' | 'onBlur'
  >
  /** Restrict which nodes can be picked; unselectable rows render without a checkbox and ignore activation */
  isNodeSelectable?: (node: TNode) => boolean
  /** Rows shown muted that cannot be picked right now; multi keeps their checkbox, disabled */
  isNodeDisabled?: (node: TNode) => boolean
  /** With `multiple`, the most nodes it takes: once it holds that many, the others show disabled */
  maxItems?: number
  /** Label of a picked node in the field, e.g. its path; defaults to `getNodeLabel` */
  getSelectedLabel?: (node: TNode) => string
  /** Label for a selected id that is missing from the data source (defaults to the raw id) */
  getMissingNodeLabel?: (nodeId: string) => string
  /** The nodes are still loading; the popup shows a loading status in place of the tree */
  loading?: boolean
  /** Called when the popup opens or closes, e.g. to load the nodes on first open */
  onOpenChange?: (open: boolean) => void
  /** Called when focus enters the field or its popup */
  onFocus?: () => void
  /** Called when focus leaves both the field and its popup */
  onBlur?: () => void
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

/** The nodes above `ids`, so the popup opens with the picked nodes in view; a single pick the tree reveals itself. */
function ancestorIds<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
  ids: readonly string[],
) {
  const above = new Set<string>()
  for (const id of ids) {
    for (
      let parent = dataSource.getParent(id);
      parent !== null && !above.has(parent);
      parent = dataSource.getParent(parent)
    ) {
      above.add(parent)
    }
  }
  return [...above]
}

/** `isNodeDisabled`, and once `picked` holds `maxItems` nodes, every node outside it too. */
function useFullDisabled<TNode extends TreeNode>(
  picked: readonly string[] | null,
  maxItems: number | undefined,
  isNodeDisabled: ((node: TNode) => boolean) | undefined,
) {
  const full =
    picked !== null && maxItems !== undefined && picked.length >= maxItems
  return useMemo(() => {
    if (!full) return isNodeDisabled
    const kept = new Set(picked)
    return (node: TNode) =>
      !kept.has(node.id) || (isNodeDisabled?.(node) ?? false)
  }, [full, picked, isNodeDisabled])
}

/** The popup's open state, reported to `onOpenChange`. */
function useOpenState(onOpenChange: ((open: boolean) => void) | undefined) {
  const [open, setOpen] = useState(false)
  const handleOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next)
      onOpenChange?.(next)
    },
    [onOpenChange],
  )
  const closePopup = useCallback(
    () => handleOpenChange(false),
    [handleOpenChange],
  )
  return { open, handleOpenChange, closePopup }
}

function TreeSelectLoading() {
  const intl = useIntl()
  return (
    <div className={styles['loading']} aria-busy>
      <Text variant="secondary" size="sm">
        {intl.formatMessage(messages.loading)}
      </Text>
    </div>
  )
}

// Keep the popover on the top/bottom axis; never flip to left/right.
const COLLISION_AVOIDANCE = { fallbackAxisSide: 'none' } as const

type TreeSelectControlProps<TNode extends TreeNode> = TreeSelectProps<TNode> & {
  field: SyntheticInputControlRenderProps
}

function TreeSelectControl<TNode extends TreeNode>({
  field,
  ...props
}: TreeSelectControlProps<TNode>) {
  const {
    dataSource,
    rootId = 'root',
    getNodeLabel,
    getNodeIcon,
    getNodeDescription,
    placeholder,
    readOnly,
    clearable,
    showSearch = true,
    defaultExpandedIds,
    className,
    positionerProps,
    isNodeSelectable,
    isNodeDisabled,
    maxItems,
    loading,
    onOpenChange,
    onFocus,
    onBlur,
  } = props

  const intl = useIntl()
  const portalContainer = usePortalContainer()
  const { open, handleOpenChange, closePopup } = useOpenState(onOpenChange)
  const triggerRef = useRef<HTMLDivElement>(null)
  const positionerRef = useRef<HTMLDivElement>(null)

  const selection = useTreeSelectState(props, rootId)
  const {
    multiple,
    singleValue,
    resolveLabel,
    selectSingle,
    toggle,
    getState,
  } = selection

  const labels = useMemo(
    () => ({
      placeholder: placeholder ?? intl.formatMessage(messages.placeholder),
      remove: intl.formatMessage(messages.remove),
      clear: intl.formatMessage(messages.clear),
      toggle: intl.formatMessage(messages.toggle),
    }),
    [intl, placeholder],
  )

  const { handleFocus, handleBlur } = useFieldFocus({
    field,
    triggerRef,
    positionerRef,
    open,
    onFocus,
    onBlur,
  })

  const mergedPositionerRef = useMergedRefs(positionerRef, positionerProps?.ref)

  const { selectedIds } = selection
  const disabledNodes = useFullDisabled(
    multiple ? selectedIds : null,
    maxItems,
    isNodeDisabled,
  )
  const expandedIds = useMemo(
    () => [
      ...(defaultExpandedIds ?? []),
      ...(multiple ? ancestorIds(dataSource, selectedIds) : []),
    ],
    [defaultExpandedIds, dataSource, multiple, selectedIds],
  )
  const treeProps = useTreeSelectRows({
    dataSource,
    isNodeSelectable,
    isNodeDisabled: disabledNodes,
    readOnly,
    multiple,
    singleValue,
    selectSingle,
    toggle,
    getState,
    resolveLabel,
    closePopup,
  })

  const {
    id,
    disabled,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
  } = field
  const triggerProps = useMemo(
    () => ({
      id,
      disabled,
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
    }),
    [id, disabled, ariaLabelledBy, ariaDescribedBy],
  )

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <TreeSelectField
        triggerProps={triggerProps}
        labels={labels}
        selection={selection}
        clearable={clearable}
        readOnly={readOnly}
        onFocus={handleFocus}
        onBlur={handleBlur}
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
          ref={mergedPositionerRef}
          onFocus={handleFocus}
          onBlur={handleBlur}
          className={cx(styles['positioner'], positionerProps?.className)}
        >
          <Popover.Popup
            aria-label={labels.placeholder}
            className={popupSurface({ list: true, class: styles['popup'] })}
          >
            {/* A fresh Field.Root: a surrounding base-ui Field's label must not
                rename the portaled search input and row checkboxes. */}
            <Field.Root className={styles['fieldShield']}>
              {loading ? (
                <TreeSelectLoading />
              ) : (
                <Tree
                  dataSource={dataSource}
                  rootId={rootId}
                  getNodeLabel={getNodeLabel}
                  getNodeIcon={getNodeIcon}
                  getNodeDescription={getNodeDescription}
                  showSearch={showSearch}
                  defaultExpandedIds={expandedIds}
                  {...treeProps}
                />
              )}
            </Field.Root>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/**
 * A dropdown that picks one node (single) or many nodes (multi) from a tree.
 */
export function TreeSelect<TNode extends TreeNode = TreeNode>(
  props: TreeSelectProps<TNode>,
) {
  const renderField = useCallback(
    (field: SyntheticInputControlRenderProps) => (
      <TreeSelectControl field={field} {...props} />
    ),
    [props],
  )
  return (
    <SyntheticInputControl
      id={props.id}
      disabled={props.disabled}
      render={renderField}
    />
  )
}
