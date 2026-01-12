import { ComponentProps } from 'react'
import Form from './theme/form'
import validator from '@rjsf/validator-ajv8'
import { RJSFSchema, UiSchema } from '@rjsf/utils'
import { Form as BaseUiForm } from '@base-ui-components/react/form'

interface JsonFormProps
  extends Omit<
    ComponentProps<typeof Form>,
    | 'schema'
    | 'uiSchema'
    | 'noHtml5Validate'
    | 'tagName'
    | 'validator'
    | 'liveValidate'
    | 'showErrorList'
  > {
  schema: RJSFSchema
  uiSchema?: UiSchema
}

export default function JsonForm({
  schema,
  uiSchema,
  formData,
  ...rest
}: JsonFormProps) {
  return (
    <div className="space-y-4">
      <Form
        schema={schema}
        uiSchema={uiSchema}
        formData={formData}
        noHtml5Validate
        tagName={BaseUiForm}
        validator={validator}
        liveValidate
        showErrorList={false}
        {...rest}
      />
    </div>
  )
}
