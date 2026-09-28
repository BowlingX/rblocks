'use client'

import { useCallback } from 'react'

import { useEditorInstanceId } from '../editor-instance-context.js'
import { isEditorInstanceActive } from '../editor-instance-registry.js'

/** Whether this editor instance owns the keyboard: it was used last and no overlay such as the preview suspends it. */
export function useKeyBindingGate(suspended: boolean) {
  const instanceId = useEditorInstanceId()
  return useCallback(
    () => !suspended && isEditorInstanceActive(instanceId),
    [suspended, instanceId],
  )
}
