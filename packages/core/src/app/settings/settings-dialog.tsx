'use client'

import { lazy } from 'react'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'

import { messages } from './settings-dialog.lang.js'
import { SettingsSkeleton } from './settings-skeleton.js'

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

  return (
    <Dialog.LazyWindow
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.title)}
      size="lg"
      fill
      fallback={<SettingsSkeleton />}
    >
      <SettingsDialogContent />
    </Dialog.LazyWindow>
  )
}
