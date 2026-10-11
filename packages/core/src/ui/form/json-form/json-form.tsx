import { type ReactNode, useCallback, useId, useMemo, useRef } from 'react'

import type { FormProps } from '@rjsf/core'

import {
  englishStringTranslator,
  type FieldPathList,
  type RJSFSchema,
  TranslatableString,
  type UiSchema,
  type ValidatorType,
} from '@rjsf/utils'
import ajvValidator from '@rjsf/validator-ajv8'
import { useIntl } from 'react-intl'

import type { FormContextType } from './theme/templates/form-context.js'

import { messages } from './json-form.lang.js'
import { ErrorsProvider, useErrors } from './theme/errors-context.js'
import { FormNavigationProvider } from './theme/form-navigation-context.js'
import { Form, type FormInstance } from './theme/form.js'
import { useInheritedFormContext } from './theme/inherited-form-context.js'
import { NestedFormBoundary } from './theme/nested-form-boundary.js'
import { useExtraErrorsFocus } from './theme/use-extra-errors-focus.js'

export {
  type CustomControlProps,
  CustomControlProvider,
  type CustomControls,
  useCustomControlContext,
} from './theme/custom-control-context.js'
export { defineCustomControls } from './theme/define-custom-controls.js'
export {
  type ExternalDataContextValue,
  useExternalDataContext,
} from './theme/external-data-context.js'
export { ExternalDataProvider } from './theme/external-data-provider.js'
export { LookupProvider } from './theme/lookup-context.js'
export {
  useYjsFormContext,
  type YjsFormContextValue,
} from './theme/yjs-form-context.js'

interface JsonFormProps<T = unknown> extends Omit<
  FormProps<T, RJSFSchema, FormContextType>,
  | 'schema'
  | 'uiSchema'
  | 'noHtml5Validate'
  | 'validator'
  | 'showErrorList'
  | 'extraErrorsBlockSubmit'
> {
  schema: RJSFSchema
  uiSchema?: UiSchema
  validator?: ValidatorType
  /**
   * Overrides the root object's Panel.Header title (defaults to 'Properties').
   * Pipes through to the root object's `ui:title`.
   */
  title?: string
  /**
   * Renders the root object's fields without the Panel wrapper (no header or
   * border chrome). Useful when the form is embedded in a surface that
   * already provides its own framing, e.g. a dialog section.
   */
  plain?: boolean
  /**
   * Rendered before the root object's title (e.g. a back button).
   */
  titlePrefix?: ReactNode
  /** Rendered at the end of the root object's header, after its validation list (e.g. a close button). */
  titleSuffix?: ReactNode
  /** Folds the root panel on its header, starting closed; the form's children fold away with it. */
  collapsed?: boolean
}

function applyTitle(uiSchema: UiSchema | undefined, title: string | undefined) {
  if (title === undefined) return uiSchema
  return { ...uiSchema, 'ui:title': title }
}

// Without 'never', RJSF re-merges array defaults index-wise into existing
// rows, resurfacing removed values; initial defaults still populate.
const DEFAULT_FORM_STATE_BEHAVIOR = {
  arrayMinItems: { populate: 'never' },
} as const

export function JsonForm<T = unknown>(props: JsonFormProps<T>) {
  return (
    <NestedFormBoundary>
      <ErrorsProvider>
        <FormNavigationProvider>
          <JsonFormInner<T> {...props} />
        </FormNavigationProvider>
      </ErrorsProvider>
    </NestedFormBoundary>
  )
}

function JsonFormInner<T>({
  schema,
  uiSchema,
  formData,
  validator,
  title,
  titlePrefix,
  titleSuffix,
  plain,
  collapsed,
  children,
  formContext,
  extraErrors,
  onSubmit,
  onError,
  translateString,
  liveValidate = true,
  idPrefix,
  ...rest
}: JsonFormProps<T>) {
  const intl = useIntl()
  const uiTranslateString = useCallback<
    NonNullable<JsonFormProps<T>['translateString']>
  >(
    (stringToTranslate, params) => {
      switch (stringToTranslate) {
        case TranslatableString.ErrorsLabel:
          return intl.formatMessage(messages.errors)
        case TranslatableString.AddItemButton:
          return intl.formatMessage(messages.addItem)
        case TranslatableString.ClearButton:
          return intl.formatMessage(messages.clearInput)
        case TranslatableString.CopyButton:
          return intl.formatMessage(messages.copy)
        case TranslatableString.RemoveButton:
          return intl.formatMessage(messages.remove)
        default:
          return englishStringTranslator(stringToTranslate, params)
      }
    },
    [intl],
  )
  const { markSubmitted } = useErrors()
  const generatedId = useId()
  const formIdPrefix =
    idPrefix ?? `form${generatedId.replaceAll(/[^a-z0-9]/giu, '')}`
  useExtraErrorsFocus(extraErrors, formIdPrefix)
  const mergedUiSchema = useMemo(
    () => applyTitle(uiSchema, title),
    [uiSchema, title],
  )
  const formRef = useRef<FormInstance<T>>(null)
  const setFieldValue = useCallback((path: FieldPathList, value: unknown) => {
    formRef.current?.setFieldValue(path, value as T)
  }, [])
  const inherited = useInheritedFormContext()
  const mergedFormContext = useMemo(() => {
    return {
      ...inherited,
      ...formContext,
      setFieldValue,
      ...(plain && { plainRoot: true }),
      ...(titlePrefix != null && { rootHeaderPrefix: titlePrefix }),
      ...(titleSuffix != null && { rootHeaderSuffix: titleSuffix }),
      ...(collapsed && { rootCollapsed: true, rootChildren: children }),
    }
  }, [
    inherited,
    formContext,
    plain,
    titlePrefix,
    titleSuffix,
    collapsed,
    children,
    setFieldValue,
  ])

  const handleSubmit = useCallback<NonNullable<typeof onSubmit>>(
    (data, event) => {
      markSubmitted()
      onSubmit?.(data, event)
    },
    [markSubmitted, onSubmit],
  )
  // RJSF calls onError when validation fails on submit; mark submitted so
  // field templates surface their inline errors even on never-blurred fields.
  const handleError = useCallback<NonNullable<typeof onError>>(
    (errors) => {
      markSubmitted()
      onError?.(errors)
    },
    [markSubmitted, onError],
  )

  return (
    <Form<T>
      ref={formRef}
      schema={schema}
      uiSchema={mergedUiSchema}
      formData={formData}
      formContext={mergedFormContext}
      extraErrors={extraErrors}
      noHtml5Validate
      idPrefix={formIdPrefix}
      validator={validator ?? ajvValidator}
      liveValidate={liveValidate}
      experimental_defaultFormStateBehavior={DEFAULT_FORM_STATE_BEHAVIOR}
      focusOnFirstError
      showErrorList="top"
      extraErrorsBlockSubmit
      translateString={translateString ?? uiTranslateString}
      onSubmit={handleSubmit}
      onError={handleError}
      {...rest}
    >
      {collapsed ? undefined : children}
    </Form>
  )
}
