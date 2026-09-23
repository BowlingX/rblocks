'use client'

import {
  type ConfirmCopy,
  type ConfirmFollowUp,
  useConfirmAction,
} from '#ui/dialog'

import type { UsageImpact } from './usage-confirm.js'

/** {@link useConfirmAction} whose dialog lists what deleting the item's tree node would break; render it with `UsageConfirm`. */
export function useUsageConfirm<T>(
  copy: ConfirmCopy | ((item: T) => ConfirmCopy),
  run: (item: T) => Promise<ConfirmFollowUp>,
  values: (item: T) => Record<string, string | null | undefined>,
  options: { nodeIdOf: (item: T) => string; impact: UsageImpact },
) {
  const { request, dialog, subject } = useConfirmAction(copy, run, values)
  return {
    request,
    dialog: {
      ...dialog,
      nodeId: subject === null ? null : options.nodeIdOf(subject),
      impact: options.impact,
    },
  }
}
