'use client'

import { type ChangeEvent, useCallback, useRef } from 'react'

import { useIntl } from 'react-intl'

import type { AvatarUploadConfigQuery } from '#gql/graphql.js'

import { Avatar } from '#ui/avatar'
import { Button } from '#ui/button'
import { formatBytes } from '#ui/format-bytes'
import { inlineRow } from '#ui/shared/inline-row.js'
import { Text } from '#ui/text'

import styles from './profile-section.module.css'
import { messages } from './profile.lang.js'
import { useAvatarActions } from './use-avatar-actions.js'

type AvatarUploadConfig = AvatarUploadConfigQuery['avatarUploadConfig']

function uploadLabel(uploading: boolean, hasImage: boolean) {
  if (uploading) return messages.uploading
  return hasImage ? messages.changePicture : messages.uploadPicture
}

interface AvatarPickerProps {
  config: AvatarUploadConfig
  name: string
  image: string | undefined
}

/** The signed-in user's picture with upload and remove actions. */
export function AvatarPicker({ config, name, image }: AvatarPickerProps) {
  const intl = useIntl()
  const maxBytes = Number(config.maxBytes)
  const { upload, remove, uploading, pending } = useAvatarActions()
  const inputRef = useRef<HTMLInputElement>(null)
  const pick = useCallback(() => inputRef.current?.click(), [])
  const handleFile = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (file) upload(file)
    },
    [upload],
  )

  return (
    <div className={styles['picker']}>
      <Avatar size="xl" src={image} alt={name} />
      <div className={styles['pickerBody']}>
        <div className={inlineRow()}>
          <Button
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={pick}
          >
            {intl.formatMessage(uploadLabel(uploading, Boolean(image)))}
          </Button>
          {image ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={remove}
            >
              {intl.formatMessage(messages.removePicture)}
            </Button>
          ) : null}
        </div>
        <Text variant="secondary" size="sm">
          {intl.formatMessage(messages.pictureHint, {
            max: formatBytes(intl, maxBytes),
          })}
        </Text>
      </div>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={config.acceptedTypes.join(',')}
        aria-label={intl.formatMessage(messages.picture)}
        onChange={handleFile}
      />
    </div>
  )
}
