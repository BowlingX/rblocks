'use client'

import { type ReactNode, useEffect, useMemo, useState } from 'react'

import { SymbolTrashContext } from '@rblocks/core/internal/cms/symbol-tree/symbol-trash-context.js'

import type { BridgeRuntime } from './bridge-runtime.js'

/** Tells the documents `children` render which symbols are in the trash, as native's `symbols.live` lists the others. */
export function LiveSymbols({
  runtime,
  children,
}: {
  runtime: BridgeRuntime
  children: ReactNode
}) {
  const [live, setLive] = useState<ReadonlySet<string> | null>(null)
  useEffect(
    () =>
      runtime.handle({
        'symbols.live': ({ symbolIds }) => setLive(new Set(symbolIds)),
      }),
    [runtime],
  )
  const isTrashed = useMemo(
    () => (live ? (symbolId: string) => !live.has(symbolId) : undefined),
    [live],
  )
  return <SymbolTrashContext value={isTrashed}>{children}</SymbolTrashContext>
}
