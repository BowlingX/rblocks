import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { Button } from '#ui/button'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Plain',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

const profileForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'profile',
    props: field.object({
      name: field.string({ label: 'Name' }),
      email: field.email({ label: 'Email' }),
    }),
  }),
)

/**
 * With `plain`, the root object renders without its Panel wrapper — no header
 * or border chrome. Use it when the surrounding surface (e.g. a dialog
 * section) already provides framing.
 */
export const Plain = meta.story({
  args: {
    plain: true,
    title: 'Profile',
    schema: profileForm.jsonSchema,
    uiSchema: profileForm.uiSchema,
    validator: profileForm.validator,
    onSubmit: fn(),
    children: (
      <div
        style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}
      >
        <Button type="submit" variant="primary" size="sm">
          Save
        </Button>
      </div>
    ),
  },
})
