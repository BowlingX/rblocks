import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  custom: { defaultMessage: 'Custom' },
  nextDevice: { defaultMessage: 'Next' },
  previousDevice: { defaultMessage: 'Previous' },
  width: { defaultMessage: 'Viewport width' },
  height: { defaultMessage: 'Viewport height' },
  widthUnit: { defaultMessage: 'W' },
  heightUnit: { defaultMessage: 'H' },
  resizeWidth: { defaultMessage: 'Resize viewport width' },
  resizeHeight: { defaultMessage: 'Resize viewport height' },
  loading: { defaultMessage: 'Loading preview' },
  back: { defaultMessage: 'Back' },
  reload: { defaultMessage: 'Reload preview' },
  fullscreen: { defaultMessage: 'Toggle fullscreen' },
  exitFullscreen: { defaultMessage: 'Exit fullscreen' },
  play: { defaultMessage: 'Preview' },
  playViewport: { defaultMessage: 'Preview {name} viewport' },
  variantMenu: { defaultMessage: 'Variant' },
  variantActive: { defaultMessage: 'Active' },
  selected: { defaultMessage: 'Selected' },
  simulatedDate: { defaultMessage: 'Simulated date' },
  simulatedDateHelp: {
    defaultMessage:
      'Renders the preview as if it were this moment: the variant is picked by its schedule and order, and symbols inside the page resolve to the variant active at that time.',
  },
  previewSettings: { defaultMessage: 'Preview settings' },
  source: { defaultMessage: 'Source' },
  sourceDraft: { defaultMessage: 'Draft' },
  sourceLive: { defaultMessage: 'Live' },
  dateSimulationActive: { defaultMessage: 'Date simulation active' },
  lockedByDate: {
    defaultMessage: 'The simulated date determines the rendered variant',
  },
  lockedByLive: {
    defaultMessage: 'The live version determines the rendered variant',
  },
  lockedByDateVariant: {
    defaultMessage:
      'The simulated date determines the rendered variant: {variant}',
  },
  lockedByLiveVariant: {
    defaultMessage:
      'The live version determines the rendered variant: {variant}',
  },
  liveNow: { defaultMessage: 'Live currently serves {variant}' },
})
