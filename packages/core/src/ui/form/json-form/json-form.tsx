import type { ComponentProps } from 'react'

import type { RJSFSchema, UiSchema, ValidatorType } from '@rjsf/utils'

import { Form as BaseUiForm } from '@base-ui/react/form'
import ajvValidator from '@rjsf/validator-ajv8'

import { ErrorsProvider } from './theme/errors-context.js'
import { FormNavigationProvider } from './theme/form-navigation-context.js'
import { Form } from './theme/form.js'

export {
  type CustomControlProps,
  CustomControlProvider,
  defineCustomControls,
  useCustomControlContext,
} from './theme/custom-control-context.js'
export {
  type ExternalDataContextValue,
  ExternalDataProvider,
  useExternalDataContext,
} from './theme/external-data-context.js'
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
  validator?: ValidatorType
}

export function JsonForm({
  schema,
  uiSchema,
  formData,
  validator,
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
          validator={validator ?? ajvValidator}
          liveValidate="onChange"
          showErrorList="top"
          {...rest}
        />
      </FormNavigationProvider>
    </ErrorsProvider>
  )
}
