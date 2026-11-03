'use client'

import { useEffect } from 'react'

import { registerSessionRecovery } from '@rblocks/core/internal/app/session-expired/session-recovery.js'

import { useBridgeRuntime } from '#bridge'

/** Has native renew a web session the server refused, instead of the web's expiry dialog. */
export function useSessionRenewal() {
  const runtime = useBridgeRuntime()
  useEffect(
    () =>
      registerSessionRecovery(
        async (reason) =>
          (await runtime.request('session.renew', { reason })).renewed,
      ),
    [runtime],
  )
}
