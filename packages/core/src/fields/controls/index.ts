'use client'

import { defineCustomControls } from '#ui/form/json-form'

import {
  LINK_CONTROL_NAME,
  LINK_LIST_CONTROL_NAME,
} from '../link/control-names.js'
import { LinkControl } from './link-control.js'
import { LinkListControl } from './link-list-control.js'

export const builtinControls = defineCustomControls({
  [LINK_CONTROL_NAME]: LinkControl,
  [LINK_LIST_CONTROL_NAME]: LinkListControl,
})

export type BuiltinControls = typeof builtinControls
