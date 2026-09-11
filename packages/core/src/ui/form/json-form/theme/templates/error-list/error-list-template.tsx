import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  type ErrorListProps,
  type RJSFSchema,
  type RJSFValidationError,
  type Registry,
  type StrictRJSFSchema,
  TranslatableString,
} from '@rjsf/utils'
import { cx } from 'cva'
import { CircleAlert, TriangleAlert } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { UnionBranchInfo } from '#ui/form/json-form/validator/zod-rjsf-validator.js'

import { Alert } from '#ui/alert'
import { Breadcrumb, type BreadcrumbItem } from '#ui/breadcrumb'
import { messages } from '#ui/form/json-form/json-form.lang.js'
import { useErrorsOptional } from '#ui/form/json-form/theme/errors-context.jsx'
import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { Popover } from '#ui/popover'
import { isIndexSegment } from '#utils/index-segment.js'

import styles from './styles.module.css'

/**
 * Converts an RJSF property path (e.g., ".foo.bar" or ".foo['bar-baz']")
 * to a field ID (e.g., "root_foo_bar" or "root_foo_bar-baz")
 */
export function propertyToFieldId(
  property: string | undefined,
  idPrefix: string,
) {
  if (!property) return idPrefix

  const path = property.startsWith('.') ? property.slice(1) : property

  // Convert bracket notation to dot notation, then split
  // e.g., "foo['bar-baz']" -> "foo.bar-baz" -> ["foo", "bar-baz"]
  const normalized = path.replaceAll(/\[['"]?([^'"[\]]+)['"]?\]/gu, '.$1')
  const parts = normalized.split('.').filter(Boolean)

  return [idPrefix, ...parts].join('_')
}

/**
 * Parses a property path into segments
 */
function parsePropertyPath(property: string | undefined) {
  if (!property) return []

  const path = property.startsWith('.') ? property.slice(1) : property

  // Convert bracket notation to dot notation, then split
  const normalized = path.replaceAll(/\[['"]?([^'"[\]]+)['"]?\]/gu, '.$1')
  return normalized.split('.').filter(Boolean)
}

type Defs = Record<string, RJSFSchema>

function resolveRef(schema: RJSFSchema | undefined, defs: Defs) {
  if (!schema?.$ref || typeof schema.$ref !== 'string') return schema
  const key = schema.$ref.replace('#/$defs/', '')
  const target = defs[key]
  if (!target) return schema
  return { ...target, ...schema, $ref: undefined as unknown as string }
}

function findInBranches(
  branches: RJSFSchema[] | undefined,
  segment: string,
  defs: Defs,
) {
  if (!branches) return
  for (const raw of branches) {
    const resolved = resolveRef(raw as RJSFSchema, defs)
    const properties = resolved?.properties as
      | Record<string, RJSFSchema>
      | undefined
    if (properties?.[segment]) return properties[segment]
  }
}

function findInDependencies(
  dependencies: Record<string, RJSFSchema> | undefined,
  segment: string,
  defs: Defs,
) {
  if (!dependencies) return
  for (const dep of Object.values(dependencies)) {
    const found = findInBranches(
      dep.oneOf as RJSFSchema[] | undefined,
      segment,
      defs,
    )
    if (found) return found
  }
}

function pickActiveBranch(
  schema: RJSFSchema,
  branch: UnionBranchInfo | undefined,
  depth: number,
  defs: Defs,
) {
  if (!branch || depth !== branch.unionPath.length) return schema
  const branches = (schema.anyOf ?? schema.oneOf) as RJSFSchema[] | undefined
  return resolveRef(branches?.[branch.branchIndex], defs) ?? schema
}

function descendSchema(
  schema: RJSFSchema | undefined,
  segment: string,
  branch: UnionBranchInfo | undefined,
  depth: number,
  defs: Defs,
) {
  const resolved = resolveRef(schema, defs)
  if (!resolved) return

  if (isIndexSegment(segment)) {
    return resolveRef(resolved.items as RJSFSchema | undefined, defs)
  }

  const current = pickActiveBranch(resolved, branch, depth, defs)
  const properties = current.properties as
    | Record<string, RJSFSchema>
    | undefined

  return (
    properties?.[segment] ??
    findInDependencies(
      current.dependencies as Record<string, RJSFSchema> | undefined,
      segment,
      defs,
    ) ??
    findInBranches(
      (current.anyOf ?? current.oneOf) as RJSFSchema[] | undefined,
      segment,
      defs,
    )
  )
}

function getTitleFromSchema(
  schema: RJSFSchema | null,
  pathSegments: string[],
  segmentIndex: number,
  branch?: UnionBranchInfo,
) {
  if (!schema) return null
  const defs = (schema.$defs as Defs | undefined) ?? {}

  let currentSchema: RJSFSchema | undefined = schema

  for (let i = 0; i <= segmentIndex; i++) {
    currentSchema = descendSchema(
      currentSchema,
      pathSegments[i]!,
      branch,
      i,
      defs,
    )
    if (!currentSchema) return null
    if (i === segmentIndex) {
      return resolveRef(currentSchema, defs)?.title || null
    }
  }

  return null
}

interface Breadcrumb {
  key: string
  label: string
  isEllipsis?: boolean
  isBranch?: boolean
}

export interface BreadcrumbLabels {
  root: string
  unionOption: (position: number) => string
}

/**
 * Builds breadcrumb segments from an error property path
 */
export function buildBreadcrumbs(
  property: string | undefined,
  schema: RJSFSchema | null,
  labels: BreadcrumbLabels,
  branch?: UnionBranchInfo,
  maxSegments = 4,
) {
  const segments = parsePropertyPath(property)
  if (segments.length === 0) return [{ key: 'root', label: labels.root }]

  const all: Breadcrumb[] = []

  for (let i = 0; i < segments.length; i++) {
    if (branch && i === branch.unionPath.length) {
      all.push({
        key: `branch:${branch.unionPath.length}:${branch.branchIndex}`,
        label: branch.branchLabel ?? labels.unionOption(branch.branchIndex + 1),
        isBranch: true,
      })
    }

    const segment = segments[i]!
    if (isIndexSegment(segment)) {
      all.push({
        key: `${i}:${segment}`,
        label: `#${Number(segment) + 1}`,
      })
    } else {
      const title = getTitleFromSchema(schema, segments, i, branch)
      all.push({ key: `${i}:${segment}`, label: title || segment })
    }
  }

  if (all.length <= maxSegments) return all

  return [
    all[0]!,
    { key: 'ellipsis', label: '…', isEllipsis: true },
    ...all.slice(all.length - (maxSegments - 2)),
  ]
}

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

    if (errorFieldId === unionFieldId) {
      void navigation.navigateToField(pickerId)
      return
    }

    // The picker may not be in the DOM yet (it can live inside a wrapping
    // popover). Navigate to it first — that only expands ancestors of the
    // picker, leaving the variant popover closed. Then check `data-value`:
    // if it matches the error's branch the inner field is reachable, so
    // descend into it; otherwise focus stays on the picker.
    const descendIntoActiveBranch = async () => {
      await navigation.navigateToField(pickerId)
      if (readActiveBranchIndex(pickerId) === branch.branchIndex) {
        await navigation.navigateToField(errorFieldId)
      }
    }
    void descendIntoActiveBranch()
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

type ErrorsPopoverProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> = {
  registry: Registry<T, S, F>
}

/**
 * Popover trigger component that can be used in Panel suffix.
 * Reads errors from ErrorsContext.
 */
export function ErrorsPopoverTrigger<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ registry }: ErrorsPopoverProps<T, S, F>) {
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

  const { translateString } = registry

  const triggerProps = useMemo(
    () => ({
      className: styles['triggerButton'],
      'aria-label': translateString(TranslatableString.ErrorsLabel),
    }),
    [translateString],
  )

  const popupProps = useMemo(() => ({ finalFocus }), [finalFocus])

  const errors = useMemo(
    () => (errorsContext?.errors ?? []).filter((error) => !isRootError(error)),
    [errorsContext?.errors],
  )
  if (!errorsContext || errors.length === 0) return null
  const { idPrefix, schema } = errorsContext

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      triggerProps={triggerProps}
      trigger={<TriangleAlert className={styles['triggerIcon']} />}
      title={translateString(TranslatableString.ErrorsLabel)}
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

function errorKey(error: RJSFValidationError) {
  return `${error.property ?? ''}|${error.name ?? ''}|${error.message ?? ''}`
}

export function dedupeErrors(errors: RJSFValidationError[]) {
  const seen = new Set<string>()
  return errors.filter((error) => {
    const key = errorKey(error)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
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
