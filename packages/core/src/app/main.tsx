'use client'

import { ComponentProps, lazy, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { ComponentRegistry, ResolveAction, SchemaRegistry } from '#cms'
import type { DocumentTypeRegistry } from '#schema'
import type { CustomControls } from '#ui/form/json-form'

import '#style.css'
import { ApolloClientProvider } from '#app/apollo'
import { AuthClientProvider } from '#app/auth/client.jsx'
import { LanguageProvider, type LoadMessages } from '#app/intl'
import {
  type RegistryInput,
  resolveRegistryInput,
} from '#app/registry-input.js'
import { SessionExpired } from '#app/session-expired'
import { AppLoader } from '#app/ui/app-loader'
import { AppSkeleton } from '#app/ui/app-skeleton'
import {
  WorkspaceConfigProvider,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { ThemeProvider } from '#ui/theme'
import { Toast, Toaster } from '#ui/toast'

const Provider = lazy(() =>
  import('#app/routes.jsx').then((m) => ({ default: m.Provider })),
)

type Props = ComponentProps<typeof AuthClientProvider> & {
  graphqlUrl?: string
  /** Registry object, or a factory receiving `intl` for localized schema metadata. */
  componentRegistry: RegistryInput<ComponentRegistry>
  documentTypeRegistry?: RegistryInput<DocumentTypeRegistry>
  resolve?: ResolveAction
  /** Additional metadata schema merged into the asset edit form. */
  assetMetadataSchema?: WorkspaceConfigValue['assetMetadataSchema']
  /** Custom form controls referenced by component, document-meta, and asset-metadata schemas via `createCustomField`. */
  customControls?: CustomControls
  /** Loads consumer message catalogs for a locale, merged into the app messages. */
  loadMessages?: LoadMessages
}

type ShellProps = Pick<
  Props,
  | 'componentRegistry'
  | 'documentTypeRegistry'
  | 'resolve'
  | 'assetMetadataSchema'
  | 'customControls'
>

function deriveSchemaRegistry(
  componentRegistry: ComponentRegistry,
): SchemaRegistry {
  const out: SchemaRegistry = {}
  for (const [key, entry] of Object.entries(componentRegistry)) {
    out[key] = entry.schema
  }
  return out
}

const Shell = ({
  componentRegistry,
  documentTypeRegistry,
  resolve,
  assetMetadataSchema,
  customControls,
}: ShellProps) => {
  const intl = useIntl()
  const resolvedComponents = useMemo(
    () => resolveRegistryInput(componentRegistry, { intl }),
    [componentRegistry, intl],
  )
  const resolvedDocumentTypes = useMemo(
    () =>
      documentTypeRegistry &&
      resolveRegistryInput(documentTypeRegistry, { intl }),
    [documentTypeRegistry, intl],
  )
  const workspaceConfig = useMemo<WorkspaceConfigValue>(
    () => ({
      schemaRegistry: deriveSchemaRegistry(resolvedComponents),
      componentRegistry: resolvedComponents,
      documentTypeRegistry: resolvedDocumentTypes,
      resolve,
      assetMetadataSchema,
      customControls,
    }),
    [
      resolvedComponents,
      resolvedDocumentTypes,
      resolve,
      assetMetadataSchema,
      customControls,
    ],
  )

  return (
    <WorkspaceConfigProvider value={workspaceConfig}>
      <Provider />
    </WorkspaceConfigProvider>
  )
}

export const Main = ({
  graphqlUrl,
  componentRegistry,
  documentTypeRegistry,
  resolve,
  assetMetadataSchema,
  customControls,
  loadMessages,
  ...authProps
}: Props) => {
  return (
    <AuthClientProvider {...authProps}>
      <ApolloClientProvider graphqlUrl={graphqlUrl}>
        <ThemeProvider>
          <Toast.Provider>
            <AppLoader>
              <LanguageProvider
                loadMessages={loadMessages}
                fallback={<AppSkeleton />}
              >
                <Shell
                  componentRegistry={componentRegistry}
                  documentTypeRegistry={documentTypeRegistry}
                  resolve={resolve}
                  assetMetadataSchema={assetMetadataSchema}
                  customControls={customControls}
                />
                <Toaster />
                <SessionExpired />
              </LanguageProvider>
            </AppLoader>
          </Toast.Provider>
        </ThemeProvider>
      </ApolloClientProvider>
    </AuthClientProvider>
  )
}
