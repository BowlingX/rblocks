import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  type ErrorListProps,
  type RJSFSchema,
  type RJSFValidationError,
  type StrictRJSFSchema,
} from '@rjsf/utils'
import { cx } from 'cva'
import { CircleAlert, TriangleAlert } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { UnionBranchInfo } from '#schema'

import { Alert } from '#ui/alert'
import { Breadcrumb, type BreadcrumbItem } from '#ui/breadcrumb'
import { messages } from '#ui/form/json-form/json-form.lang.js'
import { useErrorsOptional } from '#ui/form/json-form/theme/errors-context.jsx'
import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { Popover } from '#ui/popover'

import { dedupeErrors, errorKey } from './dedupe-errors.js'
import { buildBreadcrumbs, propertyToFieldId } from './error-path.js'
import styles from './styles.module.css'

interface ErrorBreadcrumbsProps {
  property: string | undefined
  schema: RJSFSchema | null
  branch?: UnionBranchInfo
}

function ErrorBreadcrumbs({ property, schema, branch }: ErrorBreadcrumbsProps) {
  const intl = useIntl()
  const items = useMemo<BreadcrumbItem[]>(() => {
    const crumbs = buildBreadcrumbs(
      property,
      schema,
      {
        root: intl.formatMessage(messages.form),
        unionOption: (position) =>
          intl.formatMessage(messages.unionOption, { position }),
      },
      branch,
    )
    return crumbs.map((crumb) => ({
      key: crumb.key,
      label: crumb.label,
      variant: crumb.isBranch ? 'branch' : 'default',
    }))
  }, [property, schema, branch, intl])

  return (
    <Breadcrumb
      items={items}
      separator="›"
      className={styles['breadcrumbs']}
      aria-label={intl.formatMessage(messages.fieldPath)}
    />
  )
}

function getUnionPickerId(unionFieldId: string) {
  return `${unionFieldId}__anyof_select`
}

function readActiveBranchIndex(pickerId: string) {
  const picker = document.querySelector<HTMLElement>(`#${CSS.escape(pickerId)}`)
  const value = picker?.dataset['value']
  return value == null ? null : Number(value)
}

interface ErrorItemProps {
  error: RJSFValidationError
  idPrefix: string
  schema: RJSFSchema | null
  onNavigate: () => void
}

function ErrorItem({ error, idPrefix, schema, onNavigate }: ErrorItemProps) {
  const intl = useIntl()
  const navigation = useFormNavigationOptional()
  const branch = (error.params as { union?: UnionBranchInfo } | undefined)
    ?.union
  const errorFieldId = propertyToFieldId(error.property, idPrefix)
  const errorBranchIndex = branch?.branchIndex

  const handleClick = useCallback(() => {
    onNavigate()

    if (!navigation) return
    if (!branch) {
      void navigation.navigateToField(errorFieldId)
      return
    }

    const unionFieldId = propertyToFieldId(
      `.${branch.unionPath.map(String).join('.')}`,
      idPrefix,
    )
    const pickerId = getUnionPickerId(unionFieldId)

    // The inner field exists while the picker shows the error's branch;
    // otherwise the picker is where to go.
    void navigation.navigateToField(pickerId, () =>
      errorFieldId !== unionFieldId &&
      readActiveBranchIndex(pickerId) === branch.branchIndex
        ? errorFieldId
        : undefined,
    )
  }, [errorFieldId, idPrefix, navigation, onNavigate, branch])

  return (
    <button
      type="button"
      className={styles['errorItem']}
      onClick={handleClick}
      data-error-field={errorFieldId}
      data-error-branch={errorBranchIndex}
    >
      <CircleAlert className={styles['errorIcon']} />
      <span className={styles['errorMessage']}>
        <ErrorBreadcrumbs
          property={error.property}
          schema={schema}
          branch={branch}
        />
        <span className={styles['errorText']}>
          {error.message || intl.formatMessage(messages.invalidValue)}
        </span>
      </span>
    </button>
  )
}

interface ErrorsPopoverContentProps {
  errors: RJSFValidationError[]
  idPrefix: string
  schema: RJSFSchema | null
  onNavigate: () => void
}

export function ErrorsPopoverContent({
  errors,
  idPrefix,
  schema,
  onNavigate,
}: ErrorsPopoverContentProps) {
  const intl = useIntl()
  return (
    <ul
      className={styles['errorList']}
      aria-label={intl.formatMessage(messages.formErrors)}
    >
      {errors.map((error) => (
        <li
          key={`${error.property ?? ''}|${error.name ?? ''}|${error.message ?? ''}`}
        >
          <ErrorItem
            error={error}
            idPrefix={idPrefix}
            schema={schema}
            onNavigate={onNavigate}
          />
        </li>
      ))}
    </ul>
  )
}

/** Button with a warning icon that lists the form's errors; nothing while there are none. */
export function ErrorsPopoverTrigger() {
  const intl = useIntl()
  const label = intl.formatMessage(messages.errors)
  const errorsContext = useErrorsOptional()
  const [open, setOpen] = useState(false)
  const navigatingRef = useRef(false)

  const handleNavigate = useCallback(() => {
    navigatingRef.current = true
    setOpen(false)
  }, [])

  const finalFocus = useCallback(() => {
    if (navigatingRef.current) {
      navigatingRef.current = false
      return false
    }
    return true
  }, [])

  const triggerProps = useMemo(
    () => ({
      className: styles['triggerButton'],
      'aria-label': label,
    }),
    [label],
  )

  const popupProps = useMemo(() => ({ finalFocus }), [finalFocus])

  const errors = useMemo(
    () => (errorsContext?.errors ?? []).filter((error) => !isRootError(error)),
    [errorsContext?.errors],
  )
  if (!errorsContext?.summaryVisible || errors.length === 0) return null
  const { idPrefix, schema } = errorsContext

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      triggerProps={triggerProps}
      trigger={<TriangleAlert className={styles['triggerIcon']} />}
      title={label}
      popupProps={popupProps}
    >
      <ErrorsPopoverContent
        errors={errors}
        idPrefix={idPrefix}
        schema={schema}
        onNavigate={handleNavigate}
      />
    </Popover>
  )
}

/**
 * Error list template that syncs errors to context.
 * The actual UI is rendered by ErrorsPopoverTrigger in the Panel.
 * This template returns null but updates the ErrorsContext.
 */
/** Errors that belong to the form as a whole rather than to one field. */
function isRootError(error: RJSFValidationError) {
  return !error.property || error.property === '.'
}

export function useRootErrors() {
  const errors = useErrorsOptional()?.errors
  return useMemo(
    () => errors?.filter((error) => isRootError(error)) ?? [],
    [errors],
  )
}

export function RootErrors({
  errors,
  className,
}: {
  errors: RJSFValidationError[]
  className?: string
}) {
  if (errors.length === 0) return null
  return (
    <div className={cx(styles['rootErrors'], className)}>
      {errors.map((error) => (
        <Alert key={errorKey(error)} variant="destructive">
          {error.message}
        </Alert>
      ))}
    </div>
  )
}

export function ErrorListTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ errors, schema, registry }: ErrorListProps<T, S, F>) {
  const errorsContext = useErrorsOptional()
  const idPrefix = registry.globalFormOptions.idPrefix
  const { setErrors, setIdPrefix, setSchema } = errorsContext ?? {}

  const dedupedErrors = useMemo(() => dedupeErrors(errors), [errors])

  useEffect(() => {
    setErrors?.(dedupedErrors)
    setIdPrefix?.(idPrefix)
    setSchema?.(schema)
  }, [dedupedErrors, idPrefix, schema, setErrors, setIdPrefix, setSchema])

  useEffect(() => {
    return () => {
      setErrors?.([])
    }
  }, [setErrors])

  // This template doesn't render anything - the UI is in ErrorsPopoverTrigger
  return null
}
