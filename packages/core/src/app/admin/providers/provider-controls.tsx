'use client'

import { createCustomField } from '#schema'
import { defineCustomControls } from '#ui/form/json-form'

import { TagsControl } from '../tags-control.js'

export const providerControls = defineCustomControls({ tags: TagsControl })

export const providerCustomField = createCustomField<typeof providerControls>()
