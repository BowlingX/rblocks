'use client'

import {
  createElement,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { LookupTransport } from '@rblocks/core/cms/lookups'

import { isSchemaFieldLabel } from '@rblocks/core/internal/schema/field-messages.js'
import { RawIntlProvider, useIntl } from 'react-intl'

import type { NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import {
  useBridge,
  useBridgeHandlers,
  useEditHandlers,
  useFrameChannel,
} from '#bridge'
import { labelOf } from '#render'

import { resolveLookup, searchLookup } from './lookups.js'
import { describeNode, type FormLanguage, nodeValue } from './node-form.js'
import { createNodeWriter, validateNode } from './node-writer.js'

type Doc = PageDocument<SchemaRegistry>

type Handlers = MessageHandlers<NativeMessages>

export interface InspectorBridgeProps {
  doc: Doc
  /** Runs the lookups of lookup fields; without one, native's lookups are answered `unsupported`. */
  lookups?: LookupTransport | undefined
}

function useFormLanguage(): FormLanguage {
  const intl = useIntl()
  return useMemo(
    () => ({
      locale: intl.locale,
      resolve: (source) =>
        isSchemaFieldLabel(source) ? null : intl.formatMessage(source),
      label: (node: ReactNode) =>
        labelOf(
          typeof node === 'string'
            ? node
            : createElement(RawIntlProvider, { value: intl }, node),
        ),
    }),
    [intl],
  )
}

/** Says `inspector.invalidated` once the language changed after a form was described; returns what records a description. */
function useStaleForms(locale: string) {
  const { runtime } = useBridge()
  const describedIn = useRef<string | null>(null)
  useEffect(() => {
    if (describedIn.current === null || describedIn.current === locale) return
    describedIn.current = null
    runtime.emit('inspector.invalidated', {})
  }, [runtime, locale])
  return useCallback((described: string) => {
    describedIn.current = described
  }, [])
}

function WatchedValue({ doc, nodeId }: { doc: Doc; nodeId: string }) {
  const invalidate = useFrameChannel('inspector.value', () => ({
    nodeId,
    value: nodeValue(doc, nodeId),
  }))
  useEffect(() => {
    invalidate()
    doc.ydoc.on('update', invalidate)
    return () => doc.ydoc.off('update', invalidate)
  }, [doc, invalidate])
  return null
}

/**
 * Answers native's inspector messages: describes a node's form in the page's
 * language, streams the props of the watched node, validates and writes
 * edited props and runs lookups. Says `inspector.invalidated` when the
 * language changes after it described a form, which is stale then.
 */
export function InspectorBridge({ doc, lookups }: InspectorBridgeProps) {
  const language = useFormLanguage()
  const [watched, setWatched] = useState<string | null>(null)
  const writer = useMemo(() => createNodeWriter(doc), [doc])
  const describing = useStaleForms(language.locale)
  const handlers = useMemo<Handlers>(
    () => ({
      'inspector.describe': async ({ nodeId }) => {
        describing(language.locale)
        return {
          form: await describeNode(doc, nodeId, language),
          locale: language.locale,
        }
      },
      'inspector.watch': ({ nodeId }) => setWatched(nodeId),
      'inspector.validate': ({ nodeId, value }) => ({
        issues: validateNode(doc, nodeId, value),
      }),
      'inspector.lookup': (request) => searchLookup(lookups, request),
      'inspector.resolveLookup': (request) => resolveLookup(lookups, request),
    }),
    [doc, language, lookups, describing],
  )
  useBridgeHandlers(handlers)
  const edits = useMemo<Handlers>(
    () => ({
      'inspector.update': ({ nodeId, value, path }) =>
        writer.update(nodeId, value, path),
    }),
    [writer],
  )
  useEditHandlers(edits)
  return watched ? (
    <WatchedValue key={watched} doc={doc} nodeId={watched} />
  ) : null
}
