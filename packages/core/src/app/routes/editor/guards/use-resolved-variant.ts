'use client'

import { useEffect, useMemo } from 'react'

import { useSearchParams } from 'react-router'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { byOrderIndexDesc, useDocumentVariants } from '#cms/document-variants'

interface ResolveVariantArgs {
  documentId: string | null
  variantId: string | null
  defaultVariantIdFromDb: string | null
  variants: DocumentVariantData[]
  activeVariant: DocumentVariantData | null
  loading: boolean
}

export function resolveVariantId({
  documentId,
  variantId,
  defaultVariantIdFromDb,
  variants,
  activeVariant,
  loading,
}: ResolveVariantArgs) {
  if (!documentId) return null
  if (loading || variants.length === 0) {
    if (variantId && variantId !== defaultVariantIdFromDb) return null
    return defaultVariantIdFromDb
  }
  if (activeVariant) return variantId
  const preferred = variants.find((v) => v.rowId === defaultVariantIdFromDb)
  const fallback = preferred ?? [...variants].toSorted(byOrderIndexDesc)[0]
  return fallback?.rowId ?? null
}

interface UseResolvedVariantArgs {
  documentId: string | null
  variantId: string | null
  defaultVariantIdFromDb: string | null
}

export function useResolvedVariantId({
  documentId,
  variantId,
  defaultVariantIdFromDb,
}: UseResolvedVariantArgs) {
  const [params, setParams] = useSearchParams()
  const { variants, activeVariant, loading } = useDocumentVariants(
    documentId,
    variantId,
  )

  const resolved = useMemo(
    () =>
      resolveVariantId({
        documentId,
        variantId,
        defaultVariantIdFromDb,
        variants,
        activeVariant,
        loading,
      }),
    [
      documentId,
      variantId,
      defaultVariantIdFromDb,
      variants,
      activeVariant,
      loading,
    ],
  )

  useEffect(() => {
    if (!resolved || resolved === variantId) return
    const next = new URLSearchParams(params)
    next.set('v', resolved)
    setParams(next, { replace: true })
  }, [resolved, variantId, params, setParams])

  return resolved
}
