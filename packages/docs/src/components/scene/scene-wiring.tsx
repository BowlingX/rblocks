'use client'

import { useEffect, useMemo } from 'react'

import { assetControls } from '@rblocks/core/fields/controls/asset-controls'
import { field } from '@rblocks/core/schema'
import {
  CustomControlProvider,
  JsonForm,
} from '@rblocks/core/ui/form/json-form'

import { buildPreviewProps } from '../examples/preview-helper'
import { heroProps } from '../home/wiring/hero-content'
import { heroSchema } from '../home/wiring/hero-snippet'
import {
  FIELD_SHOWN,
  FIELD_STARTS,
  heroFields,
} from '../home/wiring/wiring-steps'
import { SceneApp } from './scene-app'
import { markSceneReady, useFramePosition } from './scene-frame'
import { typedText } from './use-typed-input'

/** How long after its start a field has its value. */
const FILLED = 0.32

const shownFields = (position: number) =>
  heroFields.filter((name) => position >= FIELD_STARTS[name] + FIELD_SHOWN)
    .length

const typedField = (name: 'title' | 'subtitle') => (position: number) =>
  typedText(
    heroProps[name],
    position,
    FIELD_STARTS[name] + FIELD_SHOWN + 0.04,
    FIELD_STARTS[name] + FILLED,
  )

const typedTitle = typedField('title')
const typedSubtitle = typedField('subtitle')
const hasImage = (position: number) =>
  position >= FIELD_STARTS.background + FILLED / 2

const schemaFields = Object.entries(heroSchema.props.shape)

/** The forms of the schema with its first field, its first two and so on. */
const forms = schemaFields.map((_entry, index) =>
  buildPreviewProps(
    field.object(Object.fromEntries(schemaFields.slice(0, index + 1))),
  ),
)

function HeroForm() {
  const form = forms[useFramePosition(shownFields) - 1]
  const title = useFramePosition(typedTitle)
  const subtitle = useFramePosition(typedSubtitle)
  const image = useFramePosition(hasImage)
  const formData = useMemo(
    () => ({
      title,
      subtitle,
      background: image ? heroProps.background.input : undefined,
    }),
    [title, subtitle, image],
  )
  useEffect(markSceneReady, [])

  return (
    <div className="p-4">
      {form && (
        <JsonForm
          schema={form.jsonSchema}
          uiSchema={form.uiSchema}
          formData={formData}
          plain
        />
      )}
    </div>
  )
}

/** The form of the homepage's hero schema, which grows with the schema and fills up to the position the homepage asks for. */
export function SceneWiring() {
  return (
    <SceneApp assets>
      <CustomControlProvider controls={assetControls}>
        <HeroForm />
      </CustomControlProvider>
    </SceneApp>
  )
}
