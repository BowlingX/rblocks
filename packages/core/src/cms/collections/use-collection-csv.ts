'use client'

import { startTransition, useCallback, useMemo, useState } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { useEditorContentSource } from '#app/apollo'
import { createCollectionClient } from '#content/collections/client.js'
import { exportCsv } from '#content/collections/csv/export.js'
import {
  CsvImportError,
  type CsvImportResult,
  importCsv,
} from '#content/collections/csv/import.js'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { useToast } from '#ui/toast'

import { messages } from './collection-csv.lang.js'

const LISTED_ERROR_ROWS = 5

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url))
}

function importedToast(intl: IntlShape, result: CsvImportResult) {
  return {
    type: result.failedRows > 0 ? 'info' : 'success',
    title: intl.formatMessage(messages.imported, { count: result.imported }),
    description:
      result.failedRows > 0
        ? intl.formatMessage(messages.skipped, {
            count: result.failedRows,
            rows: intl.formatList(
              result.errors
                .slice(0, LISTED_ERROR_ROWS)
                .map((error) => String(error.row)),
            ),
          })
        : undefined,
  }
}

/** CSV import and export of a collection's drafts. */
export function useCollectionCsv(collection: CollectionSchema) {
  const intl = useIntl()
  const toast = useToast()
  const source = useEditorContentSource()
  const importFailed = useFailureToast(messages.importFailed)
  const importStopped = useFailureToast(messages.importStopped)
  const exportFailed = useFailureToast(messages.exportFailed)
  const [busy, setBusy] = useState(false)
  const client = useMemo(
    () => createCollectionClient(collection, source, { drafts: true }),
    [collection, source],
  )

  const exportFile = useCallback(async () => {
    setBusy(true)
    try {
      const chunks: string[] = []
      for await (const chunk of exportCsv(collection, client.iterate())) {
        chunks.push(chunk)
      }
      download(
        new Blob(chunks, { type: 'text/csv;charset=utf-8' }),
        `${collection.name}.csv`,
      )
    } catch (error) {
      exportFailed(error)
    } finally {
      startTransition(() => setBusy(false))
    }
  }, [collection, client, exportFailed])

  const importFile = useCallback(
    async (file: File) => {
      setBusy(true)
      try {
        toast.add(importedToast(intl, await importCsv(client, file.stream())))
      } catch (error) {
        if (error instanceof CsvImportError && error.result.imported > 0) {
          importStopped(error.cause, {
            count: error.result.imported,
            row: error.failedAtRow,
          })
        } else {
          importFailed(error instanceof CsvImportError ? error.cause : error)
        }
      } finally {
        startTransition(() => setBusy(false))
      }
    },
    [client, toast, intl, importFailed, importStopped],
  )

  return { busy, exportFile, importFile }
}
