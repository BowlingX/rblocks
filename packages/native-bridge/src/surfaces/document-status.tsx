'use client'

import { useEffect, useMemo } from 'react'

import type { DocumentStatus } from '#protocol'

import { useBridgeRuntime, useReportedValue } from '#bridge'

import type { SessionStatus } from './session-status.js'

interface DocumentStatusReporterProps {
  session: SessionStatus
  history: DocumentStatus['history']
}

/** Reports `document.status` whenever the session or the undo history changes. A missing or failed document mounts no surface, so native's waiting messages go through then, answered `unsupported`. */
export function DocumentStatusReporter({
  session,
  history,
}: DocumentStatusReporterProps) {
  const runtime = useBridgeRuntime()
  const status = useMemo(() => ({ ...session, history }), [session, history])
  useReportedValue('document.status', status)
  const settled = session.status === 'missing' || session.status === 'error'
  useEffect(() => {
    if (settled) runtime.mounted()
  }, [runtime, settled])
  return null
}
