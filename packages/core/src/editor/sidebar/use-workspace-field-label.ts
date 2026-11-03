import { useMemo } from 'react'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { fieldLabelResolver } from '#fields/list-field/field-labels.js'

/** The labels generated list controls copy from the workspace's collections and document types. */
export function useWorkspaceFieldLabel() {
  const workspaceConfig = useOptionalWorkspaceConfig()
  const collections = workspaceConfig?.collections
  const documentTypes = workspaceConfig?.documentTypeRegistry
  return useMemo(
    () =>
      fieldLabelResolver({
        collections: collections ?? {},
        documentTypes: documentTypes ?? {},
      }),
    [collections, documentTypes],
  )
}
