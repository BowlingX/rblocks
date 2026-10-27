import { type CaptureStore, createMemoryCaptureStore } from './capture-store.js'
import { createMemoryOnceStore, type OnceStore } from './once-store.js'

/** What the MCP endpoint keeps between requests; another request may reach another instance. */
export interface McpStores {
  /** The DPoP proofs and MCP App nonces already used. */
  once: OnceStore
  /** Screenshots between the app view's submit and the model's read. */
  captures: CaptureStore
}

/** Keeps the state in this process, which covers a single instance. */
export function createMemoryStores(): McpStores {
  return { once: createMemoryOnceStore(), captures: createMemoryCaptureStore() }
}

export { dpopReplayStoreOf, type OnceStore } from './once-store.js'
