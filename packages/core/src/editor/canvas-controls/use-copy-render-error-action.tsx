'use client'

import { useMemo } from 'react'

import { Bug, Check } from 'lucide-react'
import { useIntl } from 'react-intl'

import { useCopyToClipboard } from '#ui/copy-button'

import type { NodeOverlayAction } from './types.js'

import { useEditorStore } from '../editor-store-context.js'
import { messages } from './use-copy-render-error-action.lang.js'

const COPY_RENDER_ERROR_ACTION_ID = 'copy-render-error'

/** Toolbar action for a node whose component failed to render on the canvas; null while it renders fine. */
export function useCopyRenderErrorAction(nodeId: string | null) {
  const intl = useIntl()
  const details = useEditorStore((state) =>
    nodeId ? state.getRenderErrorDetails(nodeId) : null,
  )
  const { copied, copy } = useCopyToClipboard(details ?? '')

  return useMemo<NodeOverlayAction | null>(
    () =>
      details === null
        ? null
        : {
            id: COPY_RENDER_ERROR_ACTION_ID,
            label: intl.formatMessage(messages.copyErrorDetails),
            icon: copied ? <Check /> : <Bug />,
            disabled: false,
            run: () => void copy(),
          },
    [details, intl, copied, copy],
  )
}
