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
import { usePortalContainer } from '#ui/theme'
import { Tree, type TreeNode, type TreeProps } from '#ui/tree'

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
  /** Label for a selected id that is missing from the data source (defaults to the raw id) */
  getMissingNodeLabel?: (nodeId: string) => string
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
    placeholder,
    readOnly,
    clearable,
    showSearch = true,
    defaultExpandedIds,
    className,
    positionerProps,
    isNodeSelectable,
    onFocus,
    onBlur,
  } = props

  const intl = useIntl()
  const portalContainer = usePortalContainer()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLDivElement>(null)
  const positionerRef = useRef<HTMLDivElement>(null)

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

  const { handleFocus, handleBlur } = useFieldFocus({
    field,
    triggerRef,
    positionerRef,
    open,
    onFocus,
    onBlur,
  })

  const mergedPositionerRef = useMergedRefs(positionerRef, positionerProps?.ref)

  const closePopup = useCallback(() => setOpen(false), [])
  const treeProps = useTreeSelectRows({
    dataSource,
    isNodeSelectable,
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
    <Popover.Root open={open} onOpenChange={setOpen}>
      <TreeSelectField
        multiple={multiple}
        triggerProps={triggerProps}
        placeholderText={placeholderText}
        removeLabel={intl.formatMessage(messages.remove)}
        clearLabel={intl.formatMessage(messages.clear)}
        toggleLabel={intl.formatMessage(messages.toggle)}
        clearable={clearable}
        readOnly={readOnly}
        selectedIds={selectedIds}
        singleLabel={singleLabel}
        resolveLabel={resolveLabel}
        onRemove={toggle}
        onClear={clear}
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
            aria-label={placeholderText}
            className={popupSurface({ list: true, class: styles['popup'] })}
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
                {...treeProps}
              />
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
