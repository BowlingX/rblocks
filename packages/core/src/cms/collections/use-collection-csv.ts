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
import { CsvTooLargeError, MAX_BUFFERED_MB, saveCsv } from './save-csv.js'

const LISTED_ERROR_ROWS = 5

function importFailure(error: unknown) {
  return error instanceof CsvImportError
    ? {
        cause: error.cause,
        count: error.result.imported,
        row: error.failedAtRow,
      }
    : { cause: error, count: 0, row: 0 }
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
      await saveCsv(
        exportCsv(collection, client.iterate()),
        `${collection.name}.csv`,
      )
    } catch (error) {
      exportFailed(
        error instanceof CsvTooLargeError
          ? new Error(
              intl.formatMessage(messages.exportTooLarge, {
                size: MAX_BUFFERED_MB,
              }),
            )
          : error,
      )
    } finally {
      startTransition(() => setBusy(false))
    }
  }, [collection, client, exportFailed, intl])

  const importFile = useCallback(
    async (file: File) => {
      setBusy(true)
      try {
        toast.add(importedToast(intl, await importCsv(client, file.stream())))
      } catch (error) {
        const { cause, count, row } = importFailure(error)
        if (count > 0) importStopped(cause, { count, row })
        else importFailed(cause)
      } finally {
        startTransition(() => setBusy(false))
      }
    },
    [client, toast, intl, importFailed, importStopped],
  )

  return { busy, exportFile, importFile }
}
