import type { StaticDocument } from '@rblocks/core/cms/static'
import type { MessageDescriptor } from 'react-intl'

import { staticContentOf } from '#tools/static-content.js'

import type { CallToolResult } from '../bridge/host-bridge.js'

import { messages } from '../app.lang.js'
import { textOfToolResult } from '../bridge/tool-result-target.js'

export type SnapshotState =
  | { status: 'error'; message: MessageDescriptor | string }
  | { status: 'ready'; document: StaticDocument; deleted: boolean }

export function failed(message: MessageDescriptor | string): SnapshotState {
  return { status: 'error', message }
}

/** The server and the MCP client already validated the payload; only its shape is checked again here. */
export function snapshotStateOf(result: CallToolResult): SnapshotState {
  if (result.isError) {
    return failed(textOfToolResult(result) ?? messages.unreadable)
  }
  const payload = result.structuredContent as
    | { document?: unknown; deleted?: boolean }
    | undefined
  const document = staticContentOf(payload?.document)
  return document
    ? { status: 'ready', document, deleted: payload?.deleted === true }
    : failed(messages.unexpectedData)
}
