'use client'

import {
  type ComponentProps,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Popover } from '@base-ui/react/popover'
import { useIntl } from 'react-intl'

import type { TreeDataSource, TreeNode, TreeProps } from '#ui/tree'

import {
  SyntheticInputControl,
  type SyntheticInputControlRenderProps,
  useFieldFocus,
} from '#ui/form/field'
import { usePopoverStack } from '#ui/popover-stack'

import { TreeSelectPage } from './tree-select-page.js'
import { TreeSelectContent, TreeSelectPopup } from './tree-select-popup.js'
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
  /** Nodes shown muted that cannot be picked; multi keeps their checkbox, disabled */
  isNodeDisabled?: (node: TNode) => boolean
  /** With `multiple`, disables the other nodes once it holds this many */
  maxItems?: number
  /** Label of a picked node in the field, e.g. its path; defaults to `getNodeLabel` */
  getSelectedLabel?: (node: TNode) => string
  /** Label for a selected id that is missing from the data source (defaults to the raw id) */
  getMissingNodeLabel?: (nodeId: string) => string
  /** Shows a loading status in place of the tree */
  loading?: boolean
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
   * checked ids; the right mode when values are persisted.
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

function useOpenState(
  onOpenChange: ((open: boolean) => void) | undefined,
  disabled?: boolean,
) {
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
  return { open: open && !disabled, handleOpenChange, closePopup }
}

function useTreeSelectTree<TNode extends TreeNode>(
  props: TreeSelectProps<TNode>,
  closePopup: () => void,
) {
  const {
    dataSource,
    rootId = 'root',
    getNodeLabel,
    getNodeIcon,
    getNodeDescription,
    showSearch = true,
    defaultExpandedIds,
    isNodeSelectable,
    isNodeDisabled,
    maxItems,
    readOnly,
  } = props
  const selection = useTreeSelectState(props, rootId)
  const { multiple, selectedIds } = selection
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
  const rowProps = useTreeSelectRows({
    dataSource,
    isNodeSelectable,
    isNodeDisabled: disabledNodes,
    readOnly,
    multiple,
    singleValue: selection.singleValue,
    selectSingle: selection.selectSingle,
    toggle: selection.toggle,
    getState: selection.getState,
    resolveLabel: selection.resolveLabel,
    closePopup,
  })
  const tree: TreeProps<TNode> = {
    dataSource,
    rootId,
    getNodeLabel,
    getNodeIcon,
    getNodeDescription,
    showSearch,
    defaultExpandedIds: expandedIds,
    ...rowProps,
  }
  return { selection, tree }
}

function useTreeSelectLabels(placeholder: string | undefined) {
  const intl = useIntl()
  return useMemo(
    () => ({
      placeholder: placeholder ?? intl.formatMessage(messages.placeholder),
      remove: intl.formatMessage(messages.remove),
      clear: intl.formatMessage(messages.clear),
      toggle: intl.formatMessage(messages.toggle),
    }),
    [intl, placeholder],
  )
}

function useTriggerProps({
  id,
  disabled,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
}: SyntheticInputControlRenderProps) {
  return useMemo(
    () => ({
      id,
      disabled,
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
    }),
    [id, disabled, ariaLabelledBy, ariaDescribedBy],
  )
}

/** The text of the elements a field is labelled by. */
const labelText = (ids: string | undefined) =>
  (ids?.split(' ') ?? [])
    .map((id) => document.querySelector(`#${CSS.escape(id)}`)?.textContent)
    .join(' ')
    .trim()

/** Inside a popover's stack the tree opens as its next page, named like the field. */
function useStackedTree(
  labelIds: string | undefined,
  onOpenChange: (open: boolean) => void,
) {
  const stacked = usePopoverStack() !== null
  const [fieldLabel, setFieldLabel] = useState('')
  const changeOpen = useCallback(
    (open: boolean) => {
      if (open && stacked) setFieldLabel(labelText(labelIds))
      onOpenChange(open)
    },
    [stacked, labelIds, onOpenChange],
  )
  return { stacked, fieldLabel, changeOpen }
}

type TreeSelectControlProps<TNode extends TreeNode> = TreeSelectProps<TNode> & {
  field: SyntheticInputControlRenderProps
}

function TreeSelectControl<TNode extends TreeNode>({
  field,
  ...props
}: TreeSelectControlProps<TNode>) {
  const { open, handleOpenChange, closePopup } = useOpenState(
    props.onOpenChange,
    field.disabled,
  )
  const triggerRef = useRef<HTMLDivElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const { selection, tree } = useTreeSelectTree(
    { ...props, readOnly: props.readOnly || field.disabled },
    closePopup,
  )
  const labels = useTreeSelectLabels(props.placeholder)
  const { handleFocus, handleBlur } = useFieldFocus({
    field,
    triggerRef,
    positionerRef: surfaceRef,
    open,
    onFocus: props.onFocus,
    onBlur: props.onBlur,
  })
  const triggerProps = useTriggerProps(field)
  const { stacked, fieldLabel, changeOpen } = useStackedTree(
    field['aria-labelledby'],
    handleOpenChange,
  )
  const surface = { surfaceRef, onFocus: handleFocus, onBlur: handleBlur }
  const content = <TreeSelectContent loading={props.loading} tree={tree} />

  return (
    <Popover.Root open={open && !stacked} onOpenChange={changeOpen}>
      <TreeSelectField
        triggerProps={triggerProps}
        labels={labels}
        selection={selection}
        clearable={props.clearable}
        readOnly={props.readOnly}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className={props.className}
        triggerRef={triggerRef}
      />
      {stacked ? (
        <TreeSelectPage
          {...surface}
          open={open}
          onClose={closePopup}
          label={fieldLabel || labels.placeholder}
        >
          {content}
        </TreeSelectPage>
      ) : (
        <TreeSelectPopup
          {...surface}
          positionerProps={props.positionerProps}
          anchorRef={triggerRef}
          label={labels.placeholder}
        >
          {content}
        </TreeSelectPopup>
      )}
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
