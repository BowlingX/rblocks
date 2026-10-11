import {
  ASSET_CONTROL_NAME,
  ASSET_LIST_CONTROL_NAME,
} from './asset/control-names.js'
import {
  LINK_CONTROL_NAME,
  LINK_LIST_CONTROL_NAME,
} from './link/control-names.js'

/** Reference fields by the control their builder binds: what they point at and whether they hold a list. Each value stores the target under `id`. */
export const REFERENCE_CONTROLS: ReadonlyMap<
  string,
  { kind: 'asset' | 'link'; multiple: boolean }
> = new Map([
  [ASSET_CONTROL_NAME, { kind: 'asset', multiple: false }],
  [ASSET_LIST_CONTROL_NAME, { kind: 'asset', multiple: true }],
  [LINK_CONTROL_NAME, { kind: 'link', multiple: false }],
  [LINK_LIST_CONTROL_NAME, { kind: 'link', multiple: true }],
])
