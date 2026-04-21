import type { ComponentProps } from 'react'

import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { Form as BaseUiForm } from '@base-ui/react/form'
import validator from '@rjsf/validator-ajv8'

import { ErrorsProvider } from './theme/errors-context.js'
import { FormNavigationProvider } from './theme/form-navigation-context.js'
import { Form } from './theme/form.js'

// Re-export custom control context for custom field control support
export {
  type CustomControlProps,
  CustomControlProvider,
  defineCustomControls,
  useCustomControlContext,
} from './theme/custom-control-context.js'
// Re-export external data context for external field support
export {
  type ExternalDataContextValue,
  ExternalDataProvider,
  useExternalDataContext,
} from './theme/external-data-context.js'
// Re-export Y.js form context for richtext widget support
export {
  useYjsFormContext,
  type YjsFormContextValue,
  YjsFormProvider,
} from './theme/yjs-form-context.js'

interface JsonFormProps extends Omit<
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

export function JsonForm({
  schema,
  uiSchema,
  formData,
  ...rest
}: JsonFormProps) {
  return (
    <ErrorsProvider>
      <FormNavigationProvider>
        <Form
          schema={schema}
          uiSchema={uiSchema}
          formData={formData}
          noHtml5Validate
          tagName={BaseUiForm}
          validator={validator}
          liveValidate="onChange"
          showErrorList="top"
          {...rest}
        />
      </FormNavigationProvider>
    </ErrorsProvider>
  )
}
