// Stays ahead of the app's schema imports: zod only compiles schemas built after it.
import 'zod/compile'
import 'server-only'

export {
  defineApp,
  type App,
  type AppOptions,
  type AssetMetadataSchema,
  type DegradedReporter,
  type McpOptions,
} from './define.js'
export { createResolvers } from './resolvers.js'
export type { PathsInput } from './paths.js'
export type { DocumentHrefResolver } from './routing.js'
export {
  LayoutSymbol,
  PublishedPage,
  publishedPageMetadata,
  type DocumentMetadataMapper,
  type LayoutSymbolProps,
  type PublishedPageProps,
  type PublishedSegments,
} from './pages/published-page.js'
export {
  AppPage,
  appPageMetadata,
  appPageStaticParams,
  type AppPageParams,
  type AppPageProps,
  type EditorProps,
  type McpAppProps,
} from './pages/app-page.js'
