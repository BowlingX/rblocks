import type {
  ExternalField,
  ExternalFieldDescriptor,
  ResolverAdapter,
} from '#schema'

import type { PageDocument, SchemaRegistry } from '../document.js'

export interface ResolveRequest {
  resolver: string
  inputs: unknown[]
  /** Set for an explicit refresh; forwarded to the resolver as `context.refresh`. */
  refresh?: boolean
}

export interface ResolveResponse {
  data?: unknown[]
  error?: string
}

export type ResolveAction = (
  requests: ResolveRequest[],
) => Promise<ResolveResponse[]>

export type ExternalResolver = ResolverAdapter

/** A resolver registered by name; `defineResolver` results satisfy it. */
export interface NamedResolver {
  readonly name: string
  readonly adapter: ExternalResolver
}

/** Synthesizes preliminary loading-entry data from the plain field value + `resolverConfig`, shown until the resolver responds. */
export type ExternalPreview = (value: unknown, config: unknown) => unknown

export interface ExternalFieldEntry extends ExternalField<unknown, unknown> {
  inputKey: string
}

export type NodeExternalData = Record<string, ExternalFieldEntry>

export interface StoredFieldEntry extends ExternalFieldEntry {
  descriptor: ExternalFieldDescriptor
}

export type StoredNodeData = Record<string, StoredFieldEntry>

export type NodeDataMap = Map<string, StoredNodeData>

export type Listener = () => void

export interface FetchItem {
  descriptor: ExternalFieldDescriptor
  nodeId: string
  path: string[]
  input: unknown
}

export interface FieldUpdate {
  nodeId: string
  fieldPath: string
  entry: StoredFieldEntry
}

export type Batches = Map<string, FetchItem[]>

export interface ExternalDataStoreConfig<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
  resolve: ResolveAction
  previews?: Record<string, ExternalPreview>
  debounceMs?: number
}

export const DEFAULT_OBSERVE_DEBOUNCE_MS = 250
