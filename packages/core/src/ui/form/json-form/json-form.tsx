import {
  type ReactNode,
  type Ref,
  useCallback,
  useId,
  useMemo,
  useRef,
} from 'react'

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

import { messageFor } from '#utils/message-for.js'

import type { FormContextType } from './theme/templates/form-context.js'

import { useLabelSourceResolver } from './field-label-context.js'
import { DEFAULT_FORM_STATE_BEHAVIOR } from './form-defaults.js'
import { messages } from './json-form.lang.js'
import { localizeUiSchema } from './json-schema/ui-messages.js'
import { ErrorsProvider, useErrors } from './theme/errors-context.js'
import {
  FieldInfoProvider,
  type FieldInfos,
} from './theme/field-info-context.js'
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
  /** Rendered at the end of the root object's header, e.g. a close button. */
  titleSuffix?: ReactNode
  /** Folds the root panel on its header, starting closed; the form's children fold away with it. */
  collapsed?: boolean
  /** Where nested object popovers open: under their field (default), or `left` beside the form for side panels such as the inspector. */
  popoverPosition?: FormContextType['popoverPosition']
  /**
   * What a field says in the line under its control, by field path, e.g.
   * whether a slug is free. The field's error takes the line's place. Keep an
   * entry for as long as the line should stay, so the form keeps its height.
   */
  fieldInfos?: FieldInfos
}

function applyTitle(uiSchema: UiSchema | undefined, title: string | undefined) {
  if (title === undefined) return uiSchema
  return { ...uiSchema, 'ui:title': title }
}

export function JsonForm<T = unknown>({
  fieldInfos,
  ...props
}: JsonFormProps<T>) {
  return (
    <NestedFormBoundary>
      <ErrorsProvider summaryAfterSubmit={!!props.onSubmit}>
        <FormNavigationProvider>
          <FieldInfoProvider infos={fieldInfos}>
            <JsonFormInner<T> {...props} />
          </FieldInfoProvider>
        </FormNavigationProvider>
      </ErrorsProvider>
    </NestedFormBoundary>
  )
}

const RJSF_STRING_MESSAGES = {
  [TranslatableString.ErrorsLabel]: messages.errors,
  [TranslatableString.AddItemButton]: messages.addItem,
  [TranslatableString.ClearButton]: messages.clearInput,
  [TranslatableString.CopyButton]: messages.copy,
  [TranslatableString.RemoveButton]: messages.remove,
  [TranslatableString.KeyLabel]: messages.key,
}

function useUiTranslateString() {
  const intl = useIntl()
  return useCallback<NonNullable<JsonFormProps['translateString']>>(
    (stringToTranslate, params) => {
      if (stringToTranslate === TranslatableString.NewStringDefault) return ''
      const message = messageFor(RJSF_STRING_MESSAGES, stringToTranslate)
      return message
        ? intl.formatMessage(message)
        : englishStringTranslator(stringToTranslate, params)
    },
    [intl],
  )
}

type RootChromeProps = Pick<
  JsonFormProps,
  | 'formContext'
  | 'plain'
  | 'titlePrefix'
  | 'titleSuffix'
  | 'collapsed'
  | 'children'
  | 'popoverPosition'
>

function useRootFormContext<T>({
  formContext,
  plain,
  titlePrefix,
  titleSuffix,
  collapsed,
  children,
  popoverPosition,
}: RootChromeProps) {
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
      ...(popoverPosition && { popoverPosition }),
    }
  }, [
    inherited,
    formContext,
    plain,
    titlePrefix,
    titleSuffix,
    collapsed,
    children,
    popoverPosition,
    setFieldValue,
  ])
  return { formRef, mergedFormContext }
}

function useSubmitMarking<T>(
  onSubmit: JsonFormProps<T>['onSubmit'],
  onError: JsonFormProps<T>['onError'],
) {
  const { markSubmitted } = useErrors()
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
  return { handleSubmit, handleError }
}

function JsonFormInner<T>({
  uiSchema,
  title,
  titlePrefix,
  titleSuffix,
  plain,
  collapsed,
  children,
  formContext,
  popoverPosition,
  ...rest
}: Omit<JsonFormProps<T>, 'fieldInfos'>) {
  const resolveLabel = useLabelSourceResolver()
  const mergedUiSchema = useMemo(() => {
    const localized = uiSchema && localizeUiSchema(uiSchema, resolveLabel)
    return applyTitle(localized, title)
  }, [uiSchema, title, resolveLabel])
  const { formRef, mergedFormContext } = useRootFormContext<T>({
    formContext,
    plain,
    titlePrefix,
    titleSuffix,
    collapsed,
    children,
    popoverPosition,
  })

  return (
    <ConfiguredForm<T>
      ref={formRef}
      uiSchema={mergedUiSchema}
      formContext={mergedFormContext}
      {...rest}
    >
      {collapsed ? undefined : children}
    </ConfiguredForm>
  )
}

type ConfiguredFormProps<T> = Omit<
  JsonFormProps<T>,
  'title' | 'titlePrefix' | 'titleSuffix' | 'plain' | 'collapsed' | 'fieldInfos'
> & { ref: Ref<FormInstance<T>> }

function ConfiguredForm<T>({
  ref,
  validator,
  extraErrors,
  onSubmit,
  onError,
  translateString,
  liveValidate = true,
  idPrefix,
  ...rest
}: ConfiguredFormProps<T>) {
  const uiTranslateString = useUiTranslateString()
  const generatedId = useId()
  const formIdPrefix =
    idPrefix ?? `form${generatedId.replaceAll(/[^a-z0-9]/giu, '')}`
  useExtraErrorsFocus(extraErrors, formIdPrefix)
  const { handleSubmit, handleError } = useSubmitMarking(onSubmit, onError)

  return (
    <Form<T>
      ref={ref}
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
    />
  )
}
