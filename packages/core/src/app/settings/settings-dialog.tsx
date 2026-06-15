'use client'

import { Suspense, lazy, useState } from 'react'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'
import { IconButton } from '#ui/icon-button'
import { Spinner } from '#ui/spinner'

import { messages } from './settings-dialog.lang.js'
import styles from './styles.module.css'

const SettingsDialogContent = lazy(() =>
  import('#app/settings/settings-dialog-content.jsx').then((m) => ({
    default: m.SettingsDialogContent,
  })),
)

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const intl = useIntl()
  const [hasOpened, setHasOpened] = useState(false)

  useIsoLayoutEffect(() => {
    if (open) setHasOpened(true)
  }, [open])

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Window size="lg">
        <Dialog.Header
          title={intl.formatMessage(messages.title)}
          suffix={
            <Dialog.Close
              render={
                <IconButton
                  variant="ghost"
                  size="sm"
                  aria-label={intl.formatMessage(messages.close)}
                >
                  <X />
                </IconButton>
              }
            />
          }
        />
        <Dialog.Body className={styles['dialogBody']}>
          <Suspense
            fallback={
              <div className={styles['wizardSpinner']}>
                <Spinner />
              </div>
            }
          >
            {hasOpened ? <SettingsDialogContent /> : null}
          </Suspense>
        </Dialog.Body>
      </Dialog.Window>
    </Dialog.Root>
  )
}
