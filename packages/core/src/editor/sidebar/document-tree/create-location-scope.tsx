'use client'

import { type ReactNode, useMemo } from 'react'

import {
  WORKSPACE_BASE_SEGMENT,
  type WorkspaceKind,
} from '#app/routes/editor/workspace-path.js'
import { useWorkspaceTreeActiveId } from '#editor/sidebar/tree-browser/use-workspace-tree-state.js'
import {
  defaultLocation,
  TreeLocationProvider,
  treeLocationControls,
  useTreeLocationSource,
  useTreeLocationValue,
} from '#editor/tree-location'
import { type CustomControls, CustomControlProvider } from '#ui/form/json-form'
import { Spinner } from '#ui/spinner'

import styles from './create-document-form.module.css'

const NO_CONTROLS: CustomControls = {}

interface CreateLocationScopeProps {
  tree: WorkspaceKind
  /** Node type being created; decides which parents the picker offers. */
  childNodeType: string
  controls?: CustomControls
  /** Renders the form with the location it starts at: the last-clicked row, or the nearest parent that accepts the node. */
  children: (initialParent: string) => ReactNode
}

/** Loads the tree behind a create form's "Location" field and provides its control. */
export function CreateLocationScope({
  tree,
  childNodeType,
  controls = NO_CONTROLS,
  children,
}: CreateLocationScopeProps) {
  const { location } = useTreeLocationSource(tree, childNodeType)
  const value = useTreeLocationValue(location)
  const { activeId } = useWorkspaceTreeActiveId(WORKSPACE_BASE_SEGMENT[tree])
  const merged = useMemo(
    () => ({ ...treeLocationControls, ...controls }),
    [controls],
  )
  if (!value) {
    return (
      <div className={styles['loading']}>
        <Spinner />
      </div>
    )
  }
  return (
    <CustomControlProvider controls={merged}>
      <TreeLocationProvider value={value}>
        {children(defaultLocation(value, activeId))}
      </TreeLocationProvider>
    </CustomControlProvider>
  )
}
