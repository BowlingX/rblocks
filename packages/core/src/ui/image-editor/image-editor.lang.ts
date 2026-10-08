import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    editorLabel: { defaultMessage: 'Image editor' },
    toolbarLabel: { defaultMessage: 'Image transform' },
    aspectLabel: { defaultMessage: 'Aspect ratio' },
    aspectHint: { defaultMessage: 'Locks the crop box to these proportions.' },
    aspectFree: { defaultMessage: 'Free' },
    aspectOriginal: { defaultMessage: 'Original' },
    aspectSquare: { defaultMessage: 'Square (1:1)' },
    aspectStandard: { defaultMessage: 'Landscape (4:3)' },
    aspectClassic: { defaultMessage: 'Landscape (3:2)' },
    aspectWide: { defaultMessage: 'Widescreen (16:9)' },
    aspectTall: { defaultMessage: 'Vertical (9:16)' },
    aspectPortrait: { defaultMessage: 'Portrait (4:5)' },
    rotateLeft: { defaultMessage: 'Rotate left' },
    rotateRight: { defaultMessage: 'Rotate right' },
    flipHorizontal: { defaultMessage: 'Flip horizontally' },
    flipVertical: { defaultMessage: 'Flip vertically' },
    reset: { defaultMessage: 'Reset' },
    toggleGuides: { defaultMessage: 'Rule-of-thirds guides' },
    cropRegion: { defaultMessage: 'Crop region' },
    cropX: { defaultMessage: 'Crop left edge' },
    cropY: { defaultMessage: 'Crop top edge' },
    cropWidth: { defaultMessage: 'Crop width' },
    cropHeight: { defaultMessage: 'Crop height' },
    focalPoint: { defaultMessage: 'Focus point' },
    focalX: { defaultMessage: 'Focus point horizontal' },
    focalY: { defaultMessage: 'Focus point vertical' },
    focalToggle: { defaultMessage: 'Automatic focus point' },
    focalManualTitle: { defaultMessage: 'Focus point: manual' },
    focalManualHint: {
      defaultMessage:
        'Drag the marker to say what must stay in frame when a layout crops this image further. Switch on to let delivery choose instead.',
    },
    focalSmartTitle: { defaultMessage: 'Focus point: automatic' },
    focalSmartHint: {
      defaultMessage:
        'Delivery picks the region worth keeping. Switch off to place the point yourself.',
    },
  }),
  pixelValue: defineMessage<{
    readonly percent: MessageValue
    readonly px: MessageValue
  }>({ defaultMessage: '{px} px ({percent}%)' }),
}
