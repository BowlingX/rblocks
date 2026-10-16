import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    gridLabel: { defaultMessage: 'References' },
    colSource: { defaultMessage: 'Used in' },
    colVariant: { defaultMessage: 'Variant' },
    colKind: { defaultMessage: 'Reference' },
    colState: { defaultMessage: 'Found in' },
    colTarget: { defaultMessage: 'Target' },
    kindAsset: { defaultMessage: 'Asset' },
    kindLink: { defaultMessage: 'Link' },
    kindSymbol: { defaultMessage: 'Symbol' },
    kindItem: { defaultMessage: 'Item' },
    inDraft: { defaultMessage: 'Draft' },
    inPublished: { defaultMessage: 'Published' },
    untitled: { defaultMessage: 'Untitled' },
    andMore: { defaultMessage: 'And more' },
    empty: { defaultMessage: 'Nothing references this.' },
    copyIds: { defaultMessage: 'Copy document IDs' },
    copyLoadedIds: { defaultMessage: 'Copy loaded document IDs' },
    assetImpact: {
      defaultMessage:
        'Every placement of this asset stays empty until someone picks a replacement.',
    },
    itemImpact: {
      defaultMessage:
        'Pages and items that reference it show it as missing until someone picks another one.',
    },
    checkFailedBanner: { defaultMessage: 'Could not check usage' },
    checkFailed: {
      defaultMessage:
        'Deleting may break references in other documents. Try again later to see them.',
    },
  }),
  referenceCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# reference} other {# references}}',
  }),
  usageTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Usage of {name}',
  }),
  referencedByTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Referenced by {name}',
  }),
  usedBanner: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Used in one place} other {Used in # places}}',
  }),
  publishWarning: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {One reference points to content that will not be live} other {# references point to content that will not be live}}',
  }),
  publishWarningMore: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, other {More than # references point to content that will not be live}}',
  }),
  documentImpact: defineMessage<{ readonly affects: string }>({
    defaultMessage:
      '{affects, select, links {Links to it stop working until it is restored from the trash.} embeds {Pages that embed it show nothing in its place once the deletion is published. Restoring it from the trash brings every placement back.} other {Links to it stop working, and pages that embed it show nothing in its place once the deletion is published. Restoring it from the trash brings everything back.}}',
  }),
  removedReferences: defineMessage<{ readonly fields: MessageValue }>({
    defaultMessage:
      '{fields} lose the reference; restoring the item does not bring it back.',
  }),
}
