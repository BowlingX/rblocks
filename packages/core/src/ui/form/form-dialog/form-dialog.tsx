'use client'

import { type ComponentProps, type ReactNode, useCallback } from 'react'

import { Dialog } from '#ui/dialog'
import { FormContextProvider } from '#ui/form/json-form'
import { framelessPanels } from '#ui/panel'

export interface FormDialogProps {
  open: boolean
  /** Fires on Escape, backdrop press or the form's own cancel */
  onClose: () => void
  onOpenChangeComplete?: (open: boolean) => void
  /** Accessible name of the popup; the form's panel header carries the visible title. */
  label: string
  size?: ComponentProps<typeof Dialog.Popup>['size']
  children: ReactNode
}

/** Open state and close callbacks a dialog wrapping a `FormDialog` passes through. */
export type FormDialogFrameProps = Pick<
  FormDialogProps,
  'open' | 'onClose' | 'onOpenChangeComplete'
>

/** Dialog frame for a titled `JsonForm`, the same shape as the add-document dialogs. */
export function FormDialog({
  open,
  onClose,
  onOpenChangeComplete,
  label,
  size = 'sm',
  children,
}: FormDialogProps) {
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) onClose()
    },
    [onClose],
  )
  return (
    <Dialog.Root
      open={open}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Popup
          aria-label={label}
          size={size}
          className={framelessPanels}
        >
          <FormContextProvider value={FORM_CONTEXT}>
            {children}
          </FormContextProvider>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Form-level errors sit on the backdrop above the dialog, clear of its fields. */
const FORM_CONTEXT = { rootErrorsPlacement: 'above' } as const
