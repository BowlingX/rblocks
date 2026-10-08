import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Profile' },
  picture: { defaultMessage: 'Profile picture' },
  uploadPicture: { defaultMessage: 'Upload picture' },
  changePicture: { defaultMessage: 'Change picture' },
  uploading: { defaultMessage: 'Uploading…' },
  removePicture: { defaultMessage: 'Remove' },
  pictureHint: { defaultMessage: 'Cropped to a square, up to {max}.' },
  pictureUpdated: { defaultMessage: 'Profile picture updated' },
  pictureRemoved: { defaultMessage: 'Profile picture removed' },
  pictureFailed: { defaultMessage: 'Profile picture could not be updated' },
  displayName: { defaultMessage: 'Display name' },
  displayNameDescription: { defaultMessage: 'Shown to collaborators.' },
  displayNameRequired: { defaultMessage: 'Enter a display name.' },
  displayNameLength: {
    defaultMessage: 'Use 1 to {max, number} characters.',
  },
  save: { defaultMessage: 'Save' },
  saving: { defaultMessage: 'Saving…' },
  nameUpdated: { defaultMessage: 'Display name updated' },
  nameFailed: { defaultMessage: 'Display name could not be updated' },
})
