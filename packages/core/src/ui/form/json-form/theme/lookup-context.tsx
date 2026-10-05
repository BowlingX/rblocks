'use client'

import { type ReactNode, createContext, use, useMemo } from 'react'

import type { LookupTransport } from '#cms/lookups'
import type { LookupFieldMeta } from '#schema'

import { createLookupClient, type LookupClient } from '#cms/lookups/client.js'

const missingTransport: LookupTransport = () =>
  Promise.reject(new Error('No lookup transport is configured.'))

const unconfigured = createLookupClient(missingTransport)

const LookupContext = createContext<LookupClient>(unconfigured)

/** Makes lookup fields in nested forms search and label their values through `transport`. */
export function LookupProvider({
  transport,
  children,
}: {
  transport: LookupTransport | undefined
  children: ReactNode
}) {
  const client = useMemo(
    () => (transport ? createLookupClient(transport) : unconfigured),
    [transport],
  )
  return <LookupContext value={client}>{children}</LookupContext>
}

/** The lookup handle of a field, read from its `ui:options`; undefined for other fields. */
export function useLookup(uiOptions: Record<string, unknown>) {
  const client = use(LookupContext)
  const lookup = uiOptions['lookup'] as LookupFieldMeta['lookup'] | undefined
  const name = lookup?.name
  const mode = lookup?.mode
  return useMemo(
    () => (name && mode ? client.handle(name, mode) : undefined),
    [client, name, mode],
  )
}
