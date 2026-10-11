'use client'

import {
  ASSET_CONTROL_NAME,
  ASSET_LIST_CONTROL_NAME,
} from '#fields/asset/control-names.js'
import { defineCustomControls } from '#ui/form/json-form'

import { AssetListPickerControl } from '../asset-list-picker-control.js'
import { AssetPickerControl } from '../asset-picker-control.js'
import { builtinControls } from '../index.js'

/**
 * Asset picker controls, kept in a module separate from `builtinControls`
 * because they pull in the asset gallery — whose own metadata editor consumes
 * `builtinControls`. Merged into editor forms alongside `builtinControls`.
 */
export const assetControls = defineCustomControls({
  [ASSET_CONTROL_NAME]: AssetPickerControl,
  [ASSET_LIST_CONTROL_NAME]: AssetListPickerControl,
})

export type AssetControls = typeof assetControls

/** Both built-in sets, for forms offering link and asset fields. */
export const fieldControls = defineCustomControls({
  ...builtinControls,
  ...assetControls,
})
