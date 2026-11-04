'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { LookupTransport } from '@rblocks/core/cms/lookups'
import type * as z from 'zod'

import type { JsonValue, NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import { useBridgeHandlers, useEditHandlers, useFrameChannel } from '#bridge'

import { useAssetMetadataHandlers } from './asset-metadata-bridge.js'
import { useFormLanguage, useStaleForms } from './form-language.js'
import { createLookups } from './lookups.js'
import { describeNode, nodeValueReader, validateNode } from './node-form.js'
import { createNodeWriter, type NodeWriter } from './node-writer.js'

type Doc = PageDocument<SchemaRegistry>

type Handlers = MessageHandlers<NativeMessages>

interface InspectorBridgeProps {
  doc: Doc
  /** Runs the lookups of lookup fields; without one, native's lookups are answered `unsupported`. */
  lookups?: LookupTransport | undefined
  /** The site's own asset metadata; native's asset metadata questions find none without one. */
  assetMetadataSchema?: z.ZodType | undefined
}

interface NodeValue {
  nodeId: string
  value: Record<string, JsonValue>
}

interface Watch {
  nodeId: string
  /** The value the describe reply carried, when native watches the node it described last. */
  described: NodeValue | null
  seq: number
}

function WatchedValue({
  doc,
  writer,
  watch: { nodeId, described },
}: {
  doc: Doc
  writer: NodeWriter
  watch: Watch
}) {
  const [read] = useState(() => nodeValueReader(doc, nodeId))
  const invalidate = useFrameChannel(
    'inspector.value',
    () => {
      const edited = writer.pendingOf(nodeId) as NodeValue['value'] | null
      return {
        nodeId,
        value: edited ?? read(),
        pending: edited !== null,
        updateSeq: writer.updateSeq(),
      }
    },
    described
      ? { ...described, pending: false, updateSeq: writer.updateSeq() }
      : undefined,
  )
  useEffect(() => {
    doc.tree.observeNode(nodeId, invalidate)
    const stop = writer.subscribe(invalidate)
    return () => {
      doc.tree.unobserveNode(nodeId, invalidate)
      stop()
    }
  }, [doc, writer, nodeId, invalidate])
  return null
}

function useWatch(writer: NodeWriter) {
  const [watch, setWatch] = useState<Watch | null>(null)
  const lastDescribed = useRef<NodeValue | null>(null)
  const seq = useRef(0)
  const watchNode = useCallback(
    (nodeId: string | null) => {
      writer.clear()
      const last = lastDescribed.current
      lastDescribed.current = null
      seq.current += 1
      const described = last?.nodeId === nodeId ? last : null
      setWatch(nodeId === null ? null : { nodeId, described, seq: seq.current })
    },
    [writer],
  )
  const described = useCallback((value: NodeValue | null) => {
    lastDescribed.current = value
  }, [])
  return { watch, watchNode, described }
}

/**
 * Answers native's inspector messages: describes a node's form in the page's
 * language, streams the props of the watched node, validates and writes
 * edited props and runs lookups, and describes and validates the site's own
 * asset metadata. Says `inspector.invalidated` when the
 * language changes after it described a form, which is stale then.
 */
export function InspectorBridge({
  doc,
  lookups,
  assetMetadataSchema,
}: InspectorBridgeProps) {
  const language = useFormLanguage()
  const writer = useMemo(() => createNodeWriter(doc), [doc])
  const { watch, watchNode, described } = useWatch(writer)
  const describing = useStaleForms(language.locale)
  const lookup = useMemo(
    () => createLookups(lookups, doc.registry),
    [lookups, doc.registry],
  )
  const handlers = useMemo<Handlers>(
    () => ({
      'inspector.describe': async ({ nodeId }) => {
        describing(language.locale)
        const form = await describeNode(doc, nodeId, language)
        described(form && { nodeId, value: form.value })
        return { form, locale: language.locale }
      },
      'inspector.watch': ({ nodeId }) => watchNode(nodeId),
      'inspector.validate': ({ nodeId, value }) => ({
        issues: validateNode(doc, nodeId, value),
      }),
      'inspector.lookup': (request) => lookup.search(request),
      'inspector.resolveLookup': (request) => lookup.resolve(request),
    }),
    [doc, language, lookup, describing, described, watchNode],
  )
  useBridgeHandlers(handlers)
  useAssetMetadataHandlers(assetMetadataSchema, language, describing)
  const edits = useMemo<Handlers>(
    () => ({
      'inspector.update': (update) => writer.update(update),
    }),
    [writer],
  )
  useEditHandlers(edits)
  return watch ? (
    <WatchedValue key={watch.seq} doc={doc} writer={writer} watch={watch} />
  ) : null
}
