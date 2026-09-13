import type { CustomControls } from './custom-control-context.js'

export function defineCustomControls<const M extends CustomControls>(
  controls: M,
) {
  return controls
}
