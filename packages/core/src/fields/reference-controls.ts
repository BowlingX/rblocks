import {
  ASSET_CONTROL_NAME,
  ASSET_LIST_CONTROL_NAME,
} from './asset/control-names.js'
import {
  LINK_CONTROL_NAME,
  LINK_LIST_CONTROL_NAME,
} from './link/control-names.js'
import {
  ITEM_CONTROL_NAME,
  ITEM_LIST_CONTROL_NAME,
} from './reference/control-names.js'

/** Reference fields by the control their builder binds: what they point at and whether they hold a list. Each value stores the target under `id`. */
export const REFERENCE_CONTROLS: ReadonlyMap<
  string,
  { kind: 'asset' | 'link' | 'item'; multiple: boolean }
> = new Map([
  [ASSET_CONTROL_NAME, { kind: 'asset', multiple: false }],
  [ASSET_LIST_CONTROL_NAME, { kind: 'asset', multiple: true }],
  [LINK_CONTROL_NAME, { kind: 'link', multiple: false }],
  [LINK_LIST_CONTROL_NAME, { kind: 'link', multiple: true }],
  [ITEM_CONTROL_NAME, { kind: 'item', multiple: false }],
  [ITEM_LIST_CONTROL_NAME, { kind: 'item', multiple: true }],
])
