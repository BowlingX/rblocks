'use client'

import type { FocusEvent, RefObject } from 'react'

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

import { keepHeight } from './keep-height.js'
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

interface TreeSelectPopupProps<TNode extends TreeNode> {
  positionerProps: TreeSelectProps<TNode>['positionerProps']
  positionerRef: RefObject<HTMLDivElement | null>
  anchorRef: RefObject<HTMLDivElement | null>
  onFocus: (event: FocusEvent<HTMLElement>) => void
  onBlur: (event: FocusEvent<HTMLElement>) => void
  label: string
  loading: boolean | undefined
  tree: TreeProps<TNode>
}

export function TreeSelectPopup<TNode extends TreeNode>({
  positionerProps,
  positionerRef,
  anchorRef,
  onFocus,
  onBlur,
  label,
  loading,
  tree,
}: TreeSelectPopupProps<TNode>) {
  const portalContainer = usePortalContainer()
  const mergedPositionerRef = useMergedRefs(positionerRef, positionerProps?.ref)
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
          ref={keepHeight}
          aria-label={label}
          className={popupSurface({ list: true, class: styles['popup'] })}
        >
          {/* A fresh Field.Root: a surrounding base-ui Field's label must not
              rename the portaled search input and row checkboxes. */}
          <Field.Root className={styles['fieldShield']}>
            {loading ? (
              <TreeSelectLoading />
            ) : (
              <Tree {...tree} className={styles['tree']} />
            )}
          </Field.Root>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  )
}
