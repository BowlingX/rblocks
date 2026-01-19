import { Form as BaseUiForm } from '@base-ui/react/form';
import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import validator from '@rjsf/validator-ajv8';
import type { ComponentProps } from 'react';
import { ErrorsProvider } from './theme/errors-context';
import Form from './theme/form';
import { FormNavigationProvider } from './theme/form-navigation-context';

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
  schema: RJSFSchema;
  uiSchema?: UiSchema;
}

export default function JsonForm({
  schema,
  uiSchema,
  formData,
  ...rest
}: JsonFormProps) {
  return (
    <ErrorsProvider>
      <FormNavigationProvider>
        <div className="space-y-4">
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
        </div>
      </FormNavigationProvider>
    </ErrorsProvider>
  );
}
