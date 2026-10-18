'use client'

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useLayoutEffect,
  useState,
} from 'react'

import type { PreviewDocumentInfo } from '../index.js'

type Register = (document: PreviewDocumentInfo) => () => void
const DocumentContext = createContext<PreviewDocumentInfo | null>(null)
const RegisterContext = createContext<Register | null>(null)

/** Wrap the public layout so page transitions update a persistent preview toolbar. */
export function PreviewProvider({ children }: { children: ReactNode }) {
  const [document, setDocument] = useState<PreviewDocumentInfo | null>(null)
  const register = useCallback<Register>((value) => {
    setDocument(value)
    return () => setDocument((current) => (current === value ? null : current))
  }, [])
  return (
    <RegisterContext value={register}>
      <DocumentContext value={document}>{children}</DocumentContext>
    </RegisterContext>
  )
}

/** Mount with the page, not the layout or its symbols. Unmounting clears its information. */
export function PreviewDocument({
  document,
}: {
  document: PreviewDocumentInfo
}) {
  const register = use(RegisterContext)
  useLayoutEffect(() => register?.(document), [register, document])
  return null
}

export const usePreviewDocument = () => use(DocumentContext)
