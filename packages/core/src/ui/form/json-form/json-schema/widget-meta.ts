import type { UiSchema } from '@rjsf/utils'

import type { CMSFieldMeta, CMSFieldMetaWithControl } from '#schema/types.js'

export type WidgetDisposition = 'continue' | 'external' | 'terminal'

export function applyBaseMeta(meta: CMSFieldMeta, uiSchema: UiSchema) {
  if ('placeholder' in meta && meta.placeholder) {
    uiSchema['ui:placeholder'] = meta.placeholder
  }

  if ('readonly' in meta && meta.readonly) {
    uiSchema['ui:readonly'] = true
  }

  if ('enumNames' in meta && meta.enumNames) {
    uiSchema['ui:enumNames'] = meta.enumNames as string[]
  }

  if ('autocomplete' in meta && meta.autocomplete) {
    uiSchema['ui:autocomplete'] = meta.autocomplete
  }

  const options = uiOptionsOf(meta)
  if (Object.keys(options).length > 0) {
    uiSchema['ui:options'] = { ...uiSchema['ui:options'], ...options }
  }
}

const PASSTHROUGH_OPTIONS = [
  'labelPosition',
  'lookup',
  'searchPrompt',
  'unit',
  'descriptionVariant',
  'secretIsSet',
  'mono',
  'copy',
  'clearable',
  'minDate',
  'maxDate',
  'enumDescriptions',
] as const

function uiOptionsOf(meta: CMSFieldMeta) {
  const source = meta as Partial<
    Record<(typeof PASSTHROUGH_OPTIONS)[number], unknown>
  >
  return Object.fromEntries(
    PASSTHROUGH_OPTIONS.flatMap((key) =>
      source[key] ? [[key, source[key]]] : [],
    ),
  )
}

export function applyControlMeta(meta: CMSFieldMeta, uiSchema: UiSchema) {
  const metaWithControl = meta as CMSFieldMetaWithControl
  if (!metaWithControl.control) return false

  uiSchema['ui:widget'] = 'CustomControlWidget'
  uiSchema['ui:options'] = {
    ...uiSchema['ui:options'],
    controlName: metaWithControl.control.name,
    controlOptions:
      (metaWithControl.control.options as Record<string, unknown>) ?? undefined,
  }
  return true
}

export function applyWidgetMeta(meta: CMSFieldMeta, uiSchema: UiSchema) {
  if (!('widget' in meta)) return 'continue'

  switch (meta.widget) {
    case 'color':
      applyColorWidget(meta, uiSchema)
      return 'continue'
    case 'password':
      uiSchema['ui:widget'] = 'password'
      return 'continue'
    case 'hidden':
      // rjsf resolves this to its built-in HiddenWidget and suppresses the row.
      uiSchema['ui:widget'] = 'hidden'
      return 'terminal'
    case 'textarea':
      uiSchema['ui:widget'] = 'TextareaWidget'
      return 'continue'
    case 'combobox':
      uiSchema['ui:widget'] = 'ComboboxWidget'
      return 'continue'
    case 'slider':
      uiSchema['ui:widget'] = 'SliderWidget'
      return 'continue'
    case 'radio':
      uiSchema['ui:widget'] = 'RadioWidget'
      return 'continue'
    case 'collapsed':
      uiSchema['ui:options'] = { ...uiSchema['ui:options'], collapsed: true }
      return 'continue'
    case 'plain':
      uiSchema['ui:options'] = { ...uiSchema['ui:options'], plain: true }
      return 'continue'
    case 'external':
      return 'external'
    case 'lookup':
      uiSchema['ui:widget'] = 'LookupWidget'
      return 'terminal'
    case 'datetime':
      uiSchema['ui:widget'] = 'DatetimeWidget'
      return 'terminal'
    case 'date':
      uiSchema['ui:widget'] = 'DateWidget'
      return 'terminal'
    case 'richtext':
      applyRichTextField(meta, uiSchema)
      return 'terminal'
    default:
      return 'continue'
  }
}

function applyColorWidget(meta: CMSFieldMeta, uiSchema: UiSchema) {
  uiSchema['ui:widget'] = 'ColorWidget'

  const options: UiSchema['ui:options'] = {
    ...uiSchema['ui:options'],
  }

  if ('presets' in meta && meta.presets) {
    options['presets'] = meta.presets
  }
  if ('presetsOnly' in meta && meta.presetsOnly === false) {
    options['presetsOnly'] = false
  }
  if ('format' in meta && meta.format) {
    options['format'] = meta.format
  }

  if (Object.keys(options).length > 0) {
    uiSchema['ui:options'] = options
  }
}

const richTextOptionKeys = [
  'nodeClasses',
  'singleBlock',
  'features',
  'assets',
  'tables',
] as const

function applyRichTextField(meta: CMSFieldMeta, uiSchema: UiSchema) {
  uiSchema['ui:field'] = 'RichTextField'

  const options: UiSchema['ui:options'] = {
    ...uiSchema['ui:options'],
  }

  for (const key of richTextOptionKeys) {
    const value = (meta as Partial<Record<string, unknown>>)[key]
    if (value) {
      options[key] = value
    }
  }

  if (Object.keys(options).length > 0) {
    uiSchema['ui:options'] = options
  }
}
