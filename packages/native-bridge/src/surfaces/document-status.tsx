'use client'

import { useMemo } from 'react'

import type { DocumentStatus } from '#protocol'

import { useReportedValue } from '#bridge'

import type { SessionStatus } from './session-status.js'

interface DocumentStatusReporterProps {
  session: SessionStatus
  history: DocumentStatus['history']
}

/** Reports `document.status` whenever the session or the undo history changes. */
export function DocumentStatusReporter({
  session,
  history,
}: DocumentStatusReporterProps) {
  const status = useMemo(() => ({ ...session, history }), [session, history])
  useReportedValue('document.status', status)
  return null
}
