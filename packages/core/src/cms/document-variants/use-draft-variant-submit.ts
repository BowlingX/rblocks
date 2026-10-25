'use client'

import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { useFormSubmit } from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import type { DraftVariantFormData } from './draft-variant-schema.js'

export interface DraftVariantValues {
  displayName: string
  startAt: string | null
  endAt: string | null
}

/** Submit handler of a draft variant form: skips a blank name and toasts `failed` when `save` throws. */
export function useDraftVariantSubmit(
  save: (values: DraftVariantValues) => Promise<unknown>,
  failed: MessageDescriptor,
) {
  const intl = useIntl()
  const toast = useToast()
  const { submitting, submit } = useFormSubmit()

  const handleSubmit = useCallback(
    async ({ formData }: IChangeEvent<DraftVariantFormData>) => {
      const displayName = formData?.displayName?.trim()
      if (!displayName) return
      await submit(() =>
        save({
          displayName,
          startAt: formData?.startAt ?? null,
          endAt: formData?.endAt ?? null,
        }),
      ).catch(() =>
        toast.add({ title: intl.formatMessage(failed), type: 'error' }),
      )
    },
    [save, submit, failed, intl, toast],
  )

  return { submitting, handleSubmit }
}
