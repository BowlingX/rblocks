import type { Meta, StoryObj } from '@storybook/react-vite'

import { TextAlignCenter, TextAlignEnd, TextAlignStart } from 'lucide-react'
import { fn } from 'storybook/test'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'

const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/Radios',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const radioEnumForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'radioEnum',
    props: field.object({
      viewMode: field.enum({
        label: 'View Mode',
        description: 'Choose how to display items',
        widget: 'radio',
        options: [
          { value: 'list', label: 'List View' },
          { value: 'grid', label: 'Grid View' },
          { value: 'board', label: 'Board View' },
        ],
      }),
      sortOrder: field.enum({
        label: 'Sort Order',
        widget: 'radio',
        options: [
          { value: 'asc', label: 'Ascending' },
          { value: 'desc', label: 'Descending' },
        ],
      }),
      timeRange: field.enum({
        label: 'Time Range',
        widget: 'radio',
        options: [
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'year', label: 'Year' },
        ],
      }),
    }),
  }),
)

/**
 * Form with radio segment buttons for enum fields
 */
export const WithRadioEnums: Story = {
  args: {
    schema: radioEnumForm.jsonSchema,
    uiSchema: radioEnumForm.uiSchema,
    validator: radioEnumForm.validator,
    formData: { viewMode: 'list', sortOrder: 'asc', timeRange: 'week' },
    onChange: fn(),
  },
}

const nullableRadioEnumForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'nullableRadioEnum',
    props: field.object({
      viewMode: field
        .enum({
          label: 'View Mode (nullable, starts null)',
          widget: 'radio',
          options: [
            { value: 'list', label: 'List View' },
            { value: 'grid', label: 'Grid View' },
            { value: 'board', label: 'Board View' },
          ],
        })
        .nullable(),
      sortOrder: field
        .enum({
          label: 'Sort Order (nullable, starts with value)',
          widget: 'radio',
          options: [
            { value: 'asc', label: 'Ascending' },
            { value: 'desc', label: 'Descending' },
          ],
        })
        .nullable(),
      timeRange: field.enum({
        label: 'Time Range (required)',
        widget: 'radio',
        options: [
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'year', label: 'Year' },
        ],
      }),
    }),
  }),
)

/**
 * Form with nullable radio enum fields that start with null/undefined values
 */
export const WithNullableRadioEnums: Story = {
  args: {
    schema: nullableRadioEnumForm.jsonSchema,
    uiSchema: nullableRadioEnumForm.uiSchema,
    validator: nullableRadioEnumForm.validator,
    formData: { viewMode: null, sortOrder: 'asc', timeRange: 'week' },
    onChange: fn(),
  },
}

const radiuEnumsWithIcons = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'iconEnums',
    props: field.object({
      position: field
        .enum({
          label: 'Alignment',
          widget: 'radio',
          description: 'Select the alignment of the text',
          options: [
            { value: 'left', label: <TextAlignStart aria-label="start" /> },
            { value: 'center', label: <TextAlignCenter aria-label="center" /> },
            { value: 'right', label: <TextAlignEnd aria-label="right" /> },
          ],
        })
        .default('left'),
    }),
  }),
)

/**
 * Form with nullable radio enum fields that start with null/undefined values
 */
export const WithIconLabels: Story = {
  args: {
    schema: radiuEnumsWithIcons.jsonSchema,
    uiSchema: radiuEnumsWithIcons.uiSchema,
    validator: radiuEnumsWithIcons.validator,
    formData: {},
    onChange: fn(),
  },
}
