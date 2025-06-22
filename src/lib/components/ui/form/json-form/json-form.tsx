import { useState, useCallback } from 'react'
import Form from './theme/form'
import validator from '@rjsf/validator-ajv8'
import { RJSFSchema, UiSchema } from '@rjsf/utils'
import { Form as BaseUiForm } from '@base-ui-components/react/form'

interface JsonFormProps {
  schema: RJSFSchema
  uiSchema?: UiSchema
  formData?: any
  onChange?: (data: any) => void
  onError?: (errors: any[]) => void
  onSubmit?: (data: any) => void
}

export default function JsonForm({
  schema,
  uiSchema,
  formData = {},
  onChange,
  onError,
  onSubmit,
}: JsonFormProps) {
  const [data, setData] = useState(formData)

  const handleChange = useCallback(
    ({ formData }: { formData: any }) => {
      setData(formData)
      onChange?.(formData)
    },
    [onChange],
  )

  const handleError = useCallback(
    (errors: any[]) => {
      onError?.(errors)
    },
    [onError],
  )

  const handleSubmit = useCallback(
    ({ formData }: { formData: any }) => {
      onSubmit?.(formData)
    },
    [onSubmit],
  )

  return (
    <div className="space-y-4">
      <Form
        schema={schema}
        uiSchema={uiSchema}
        formData={data}
        noHtml5Validate
        tagName={BaseUiForm}
        onChange={handleChange}
        onError={handleError}
        onSubmit={handleSubmit}
        validator={validator}
        liveValidate
        showErrorList={false}
      >
        {onSubmit && (
          <button
            type="submit"
            className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:outline-none dark:bg-blue-500 dark:hover:bg-blue-600"
          >
            Submit
          </button>
        )}
      </Form>
    </div>
  )
}
