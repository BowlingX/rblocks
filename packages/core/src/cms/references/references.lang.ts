import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  gridLabel: { defaultMessage: 'References' },
  colDocument: { defaultMessage: 'Document' },
  colVariant: { defaultMessage: 'Variant' },
  colKind: { defaultMessage: 'Reference' },
  colState: { defaultMessage: 'Found in' },
  colTarget: { defaultMessage: 'Target' },
  kindAsset: { defaultMessage: 'Asset' },
  kindLink: { defaultMessage: 'Link' },
  kindSymbol: { defaultMessage: 'Symbol' },
  inDraft: { defaultMessage: 'Draft' },
  inPublished: { defaultMessage: 'Published' },
  untitled: { defaultMessage: 'Untitled' },
  empty: { defaultMessage: 'Nothing references this.' },
  referenceCount: {
    defaultMessage: '{count, plural, one {# reference} other {# references}}',
  },
  copyIds: { defaultMessage: 'Copy document IDs' },
  copyLoadedIds: { defaultMessage: 'Copy loaded document IDs' },
  usageTitle: { defaultMessage: 'Usage of {name}' },
  referencedByTitle: { defaultMessage: 'Referenced by {name}' },
  usedBanner: {
    defaultMessage:
      '{count, plural, one {Used in one place} other {Used in # places}}',
  },
  assetImpact: {
    defaultMessage:
      'Every placement of this asset stays empty until someone picks a replacement.',
  },
  documentImpact: {
    defaultMessage:
      '{affects, select, links {Links to it stop working until it is restored from the trash.} embeds {Its symbol embeds are removed from these drafts, and restoring it from the trash does not bring them back.} other {Links to it stop working until it is restored from the trash. Its symbol embeds are removed from these drafts and do not come back with a restore.}}',
  },
  checkFailedBanner: { defaultMessage: 'Could not check usage' },
  checkFailed: {
    defaultMessage:
      'Deleting may break references in other documents. Try again later to see them.',
  },
})
