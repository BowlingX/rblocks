import { useCallback } from 'react'

import { FolderPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { isFolderNameConflict } from '#cms/tree-core'
import { fieldErrorSchema } from '#ui/form/json-form'

import { messages } from './create-folder.lang.js'

/** Trigger props shared by every "create folder" popover. */
export const FOLDER_POPOVER = {
  title: messages.title,
  label: messages.ariaLabel,
  icon: <FolderPlus />,
}

export function useFolderErrorSchema() {
  const intl = useIntl()
  return useCallback(
    (error: unknown) =>
      fieldErrorSchema(
        intl.formatMessage(
          isFolderNameConflict(error)
            ? messages.nameConflict
            : messages.createFailed,
        ),
        'name',
      ),
    [intl],
  )
}
