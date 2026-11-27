import { useEffect, useMemo } from 'react'

import type { LookupTransport } from '@rblocks/core/cms/lookups'

import type { NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import { useBridge, useBridgeHandlers } from '#bridge'

import { createColorWatch } from './colors.js'
import { createLookups } from './lookups.js'

/** Answers `lookup.*` and `colors.resolve`, and says `colors.changed` when colors it resolved draw differently. */
export function useLookupAndColorHandlers(
  transport: LookupTransport | undefined,
) {
  const { runtime } = useBridge()
  const lookups = useMemo(() => createLookups(transport), [transport])
  const colors = useMemo(
    () =>
      createColorWatch((changes) => runtime.emit('colors.changed', changes)),
    [runtime],
  )
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'lookup.search': (request) => lookups.search(request),
      'lookup.resolve': (request) => lookups.resolve(request),
      'colors.resolve': ({ values }) => ({ colors: colors.resolve(values) }),
    }),
    [lookups, colors],
  )
  useBridgeHandlers(handlers)
  useEffect(() => colors.watch(), [colors])
}
