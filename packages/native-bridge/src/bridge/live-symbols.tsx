'use client'

import { type ReactNode, useMemo, useState } from 'react'

import {
  type IsSymbolTrashed,
  SymbolTrashContext,
} from '@rblocks/core/internal/cms/symbol-tree/symbol-trash-context.js'

import type { NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import { useBridgeHandlers } from './use-bridge-hooks.js'

/** Tells the documents `children` render which symbols are in the trash, as native's `symbols.live` lists the others. */
export function LiveSymbols({ children }: { children: ReactNode }) {
  const [isTrashed, setIsTrashed] = useState<IsSymbolTrashed>()
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'symbols.live': ({ symbolIds }) => {
        const live = new Set(symbolIds)
        setIsTrashed(() => (symbolId: string) => !live.has(symbolId))
      },
    }),
    [],
  )
  useBridgeHandlers(handlers)
  return <SymbolTrashContext value={isTrashed}>{children}</SymbolTrashContext>
}
