'use client'

import type { FocusEvent, ReactNode, RefObject } from 'react'

import { Field } from '@base-ui/react/field'
import { Popover } from '@base-ui/react/popover'
import { useMergedRefs } from '@base-ui/utils/useMergedRefs'
import { cx } from 'cva'
import { useIntl } from 'react-intl'

import {
  DROPDOWN_COLLISION_AVOIDANCE,
  popupSurface,
} from '#ui/form/popup-surface.js'
import { Text } from '#ui/text'
import { usePortalContainer } from '#ui/theme'
import { Tree, type TreeNode, type TreeProps } from '#ui/tree'

import type { TreeSelectProps } from './tree-select.js'

import styles from './styles.module.css'
import { messages } from './tree-select.lang.js'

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

/** What the popup and the page around the tree share. */
export interface TreeSelectSurfaceProps {
  surfaceRef: RefObject<HTMLDivElement | null>
  onFocus: (event: FocusEvent<HTMLElement>) => void
  onBlur: (event: FocusEvent<HTMLElement>) => void
  label: string
}

/** The tree, or a loading status in its place. */
export function TreeSelectContent<TNode extends TreeNode>({
  loading,
  tree,
}: {
  loading: boolean | undefined
  tree: TreeProps<TNode>
}) {
  return (
    // A fresh Field.Root: a surrounding base-ui Field's label must not
    // rename the portaled search input and row checkboxes.
    <Field.Root className={styles['fieldShield']}>
      {loading ? <TreeSelectLoading /> : <Tree {...tree} />}
    </Field.Root>
  )
}

interface TreeSelectPopupProps extends TreeSelectSurfaceProps {
  positionerProps: TreeSelectProps['positionerProps']
  anchorRef: RefObject<HTMLDivElement | null>
  children: ReactNode
}

export function TreeSelectPopup({
  positionerProps,
  surfaceRef,
  anchorRef,
  onFocus,
  onBlur,
  label,
  children,
}: TreeSelectPopupProps) {
  const portalContainer = usePortalContainer()
  const mergedPositionerRef = useMergedRefs(surfaceRef, positionerProps?.ref)
  return (
    <Popover.Portal container={portalContainer}>
      <Popover.Positioner
        anchor={anchorRef}
        sideOffset={8}
        align="start"
        collisionAvoidance={DROPDOWN_COLLISION_AVOIDANCE}
        {...positionerProps}
        ref={mergedPositionerRef}
        onFocus={onFocus}
        onBlur={onBlur}
        className={cx(styles['positioner'], positionerProps?.className)}
      >
        <Popover.Popup
          aria-label={label}
          className={popupSurface({ list: true, class: styles['popup'] })}
        >
          {children}
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  )
}
