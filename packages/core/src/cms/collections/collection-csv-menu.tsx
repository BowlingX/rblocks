'use client'

import { type ChangeEvent, useCallback, useRef } from 'react'

import { Ellipsis, FileDown, FileUp } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { Menu } from '#ui/menu'

import { messages } from './collections-view.lang.js'
import { useCollectionCsv } from './use-collection-csv.js'

/** The toolbar menu importing a CSV file into a collection and exporting its items. */
export function CollectionCsvMenu({
  collection,
  readOnly,
}: {
  collection: CollectionSchema
  readOnly: boolean
}) {
  const intl = useIntl()
  const { busy, exportFile, importFile } = useCollectionCsv(collection)
  const fileInput = useRef<HTMLInputElement>(null)
  const pickFile = useCallback(() => fileInput.current?.click(), [])
  const exportItems = useCallback(() => void exportFile(), [exportFile])
  const handleFile = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (file) void importFile(file)
    },
    [importFile],
  )
  return (
    <>
      <Menu.Root>
        <Menu.IconTrigger
          variant="ghost"
          size="sm"
          label={intl.formatMessage(messages.moreActions)}
          disabled={busy}
        >
          <Ellipsis />
        </Menu.IconTrigger>
        <Menu.Portal>
          <Menu.Positioner align="end">
            <Menu.Popup>
              {readOnly ? null : (
                <Menu.Item icon={<FileUp />} onClick={pickFile}>
                  {intl.formatMessage(messages.importCsv)}
                </Menu.Item>
              )}
              <Menu.Item icon={<FileDown />} onClick={exportItems}>
                {intl.formatMessage(messages.exportCsv)}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={handleFile}
      />
    </>
  )
}
