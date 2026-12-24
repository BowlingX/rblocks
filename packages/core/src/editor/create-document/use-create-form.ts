'use client'

import { useCallback, useMemo, useState } from 'react'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'

import { documentTreeDescriptor, hasHomepage } from '#cms/document-tree'
import { useTreeData } from '#cms/tree-core'
import { useNodeFormData } from '#editor/create-node'
import { parentIdOf } from '#editor/tree-location'

import type { DetailsFormData } from './details-schema.js'
import type { DocumentStartValue } from './document-start-context.js'

import {
  type PropertyValues,
  useStartProperties,
} from './use-start-properties.js'

function useHomepageExists(tree: WorkspaceKind) {
  const { allNodes } = useTreeData(
    documentTreeDescriptor,
    'cache-first',
    tree !== 'document',
  )
  return useMemo(
    () => tree !== 'document' || hasHomepage(allNodes),
    [tree, allNodes],
  )
}

function useDetails(
  tree: WorkspaceKind,
  initialParent: string,
  initialStart: string | undefined,
) {
  const homepageExists = useHomepageExists(tree)
  const autoSlug = useCallback(
    ({ parent }: DetailsFormData) =>
      homepageExists || parentIdOf(parent) !== null,
    [homepageExists],
  )
  const { formData, applyChange } = useNodeFormData<DetailsFormData>(
    () => ({
      name: '',
      parent: initialParent,
      slug: '',
      ...(initialStart !== undefined && { start: initialStart }),
    }),
    autoSlug,
  )
  return {
    details: formData,
    setDetails: applyChange,
    homepage: !autoSlug(formData),
  }
}

const NO_VALUES: PropertyValues = {}

/** The values typed for each start, so another choice begins with its own and keeps these. */
function usePropertyValues(startId: string, initial = NO_VALUES) {
  const [typed, setTyped] = useState<Record<string, PropertyValues>>({})
  const setValues = useCallback(
    (values: PropertyValues) =>
      setTyped((current) => ({ ...current, [startId]: values })),
    [startId],
  )
  return { values: typed[startId] ?? initial, setValues }
}

export function useCreateForm(
  tree: WorkspaceKind,
  initialParent: string,
  starts: DocumentStartValue | null,
) {
  const { details, setDetails, homepage } = useDetails(
    tree,
    initialParent,
    starts?.initial,
  )
  const { start: startId = '' } = details
  const start = useMemo(
    () => starts?.source.getNode(startId)?.start ?? null,
    [starts, startId],
  )
  const startGone = starts !== null && start === null
  const startProperties = useStartProperties(start)
  const { values, setValues } = usePropertyValues(
    startId,
    startProperties.properties?.initial,
  )
  return {
    // A template deleted meanwhile leaves the choice open again.
    details: useMemo(
      () => (startGone ? { ...details, start: '' } : details),
      [details, startGone],
    ),
    setDetails,
    homepage,
    start,
    ...startProperties,
    values,
    setValues,
  }
}
