'use client'

import { createContext, use } from 'react'

import type { PageDocument } from '#cms/document/create-page-document.js'
import type { SchemaRegistry } from '#cms/document/types.js'
import type { ExternalDataStore } from '#cms/external-data/store/create-store.js'

import type { DocumentTarget } from './document-target.js'

export interface OpenDocumentValue {
  /** The target being opened; null when none is. */
  target: DocumentTarget | null
  /** Page document of the target's variant; null until it is created. */
  doc: PageDocument<SchemaRegistry> | null
  externalDataStore: ExternalDataStore<SchemaRegistry> | undefined
  /** The room has synced the document and the assets it references are loaded. */
  ready: boolean
}

/** The session `OpenDocument` provides; stories and tests provide it directly. */
export const OpenDocumentContext = createContext<OpenDocumentValue | null>(null)

/** The document opened by the nearest `OpenDocument`. */
export function useOpenDocument() {
  const value = use(OpenDocumentContext)
  if (!value) {
    throw new Error('useOpenDocument must be used within OpenDocument')
  }
  return value
}

/** The target of the nearest `OpenDocument`; it trails a newly requested target until that has loaded. Null outside one. */
export function useOpenTarget() {
  return use(OpenDocumentContext)?.target ?? null
}
