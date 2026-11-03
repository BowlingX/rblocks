import type {
  BackendProvidersProps,
  WorkspaceProvidersProps,
} from '#app/app-providers.jsx'

type WorkspaceProps = Omit<
  WorkspaceProvidersProps,
  'children' | 'fallback' | 'language'
>

/** The props of a page that renders inside `BackendProviders` and `WorkspaceProviders`. */
export type ProviderProps = Omit<BackendProvidersProps, 'children'> &
  WorkspaceProps

/** Splits a page's props into those of `BackendProviders` and of `WorkspaceProviders`. */
export function splitProviderProps<P extends ProviderProps>({
  componentRegistry,
  documentTypeRegistry,
  collections,
  resolve,
  lookupUrl,
  assetMetadataSchema,
  customControls,
  resolveDocumentHref,
  previewUrl,
  loadMessages,
  ...backend
}: P) {
  const workspace: WorkspaceProps = {
    componentRegistry,
    documentTypeRegistry,
    collections,
    resolve,
    lookupUrl,
    assetMetadataSchema,
    customControls,
    resolveDocumentHref,
    previewUrl,
    loadMessages,
  }
  return { backend, workspace }
}
