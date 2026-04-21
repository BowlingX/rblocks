import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  type ErrorListProps,
  type RJSFSchema,
  type RJSFValidationError,
  type Registry,
  type StrictRJSFSchema,
  TranslatableString,
} from '@rjsf/utils'
import { CircleAlert, TriangleAlert } from 'lucide-react'

import { useErrorsOptional } from '#ui/form/json-form/theme/errors-context.jsx'
import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { Popover } from '#ui/popover'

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

  // Remove leading dot if present
  const path = property.startsWith('.') ? property.slice(1) : property

  // Convert bracket notation to dot notation, then split
  // e.g., "foo['bar-baz']" -> "foo.bar-baz" -> ["foo", "bar-baz"]
  const normalized = path.replaceAll(/\[['"]?([^'"[\]]+)['"]?\]/g, '.$1')
  const parts = normalized.split('.').filter(Boolean)

  return [idPrefix, ...parts].join('_')
}

/**
 * Parses a property path into segments
 */
function parsePropertyPath(property: string | undefined) {
  if (!property) return []

  // Remove leading dot if present
  const path = property.startsWith('.') ? property.slice(1) : property

  // Convert bracket notation to dot notation, then split
  const normalized = path.replaceAll(/\[['"]?([^'"[\]]+)['"]?]/g, '.$1')
  return normalized.split('.').filter(Boolean)
}

/**
 * Gets the title for a path segment from the schema
 */
function getTitleFromSchema(
  schema: RJSFSchema | null,
  pathSegments: string[],
  segmentIndex: number,
) {
  if (!schema) return null

  let currentSchema: RJSFSchema | undefined = schema

  for (let i = 0; i <= segmentIndex; i++) {
    const segment = pathSegments[i]!
    if (!currentSchema) break

    if (/^\d+$/.test(segment)) {
      currentSchema = currentSchema.items as RJSFSchema | undefined
      continue
    }

    const properties = currentSchema.properties as
      | Record<string, RJSFSchema>
      | undefined
    if (properties?.[segment]) {
      currentSchema = properties[segment]
      if (i === segmentIndex) {
        return currentSchema?.title || null
      }
    } else {
      break
    }
  }

  return null
}

/**
 * Builds breadcrumb segments from an error property path
 */
function buildBreadcrumbs(
  property: string | undefined,
  schema: RJSFSchema | null,
  maxSegments = 4,
) {
  const segments = parsePropertyPath(property)
  if (segments.length === 0) return [{ key: 'root', label: 'Form' }]

  const breadcrumbs: { key: string; label: string; isEllipsis?: boolean }[] = []

  // If too many segments, show first, ellipsis, and last few
  if (segments.length > maxSegments) {
    // First segment
    const firstTitle = getTitleFromSchema(schema, segments, 0)
    breadcrumbs.push({
      key: `0:${segments[0]!}`,
      label: firstTitle || segments[0]!,
    })

    breadcrumbs.push({ key: 'ellipsis', label: '…', isEllipsis: true })

    const startIndex = segments.length - (maxSegments - 2)
    for (let i = startIndex; i < segments.length; i++) {
      const segment = segments[i]!
      if (/^\d+$/.test(segment)) {
        breadcrumbs.push({
          key: `${i}:${segment}`,
          label: `#${Number.parseInt(segment, 10) + 1}`,
        })
      } else {
        const title = getTitleFromSchema(schema, segments, i)
        breadcrumbs.push({ key: `${i}:${segment}`, label: title || segment })
      }
    }
  } else {
    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i]!
      if (/^\d+$/.test(segment)) {
        breadcrumbs.push({
          key: `${i}:${segment}`,
          label: `#${Number.parseInt(segment, 10) + 1}`,
        })
      } else {
        const title = getTitleFromSchema(schema, segments, i)
        breadcrumbs.push({ key: `${i}:${segment}`, label: title || segment })
      }
    }
  }

  return breadcrumbs
}

interface ErrorBreadcrumbsProps {
  property: string | undefined
  schema: RJSFSchema | null
}

function ErrorBreadcrumbs({ property, schema }: ErrorBreadcrumbsProps) {
  const breadcrumbs = useMemo(
    () => buildBreadcrumbs(property, schema),
    [property, schema],
  )

  return (
    <span className={styles['breadcrumbs']}>
      {breadcrumbs.map((crumb, index) => (
        <span key={crumb.key} className={styles['breadcrumbItem']}>
          {index > 0 && (
            <span className={styles['breadcrumbSeparator']}>›</span>
          )}
          <span
            className={
              crumb.isEllipsis
                ? styles['breadcrumbEllipsis']
                : styles['breadcrumbLabel']
            }
          >
            {crumb.label}
          </span>
        </span>
      ))}
    </span>
  )
}

interface ErrorItemProps {
  error: RJSFValidationError
  idPrefix: string
  schema: RJSFSchema | null
  onNavigate: () => void
}

function ErrorItem({ error, idPrefix, schema, onNavigate }: ErrorItemProps) {
  const navigation = useFormNavigationOptional()

  const handleClick = useCallback(() => {
    const fieldId = propertyToFieldId(error.property, idPrefix)
    navigation?.navigateToField(fieldId)
    onNavigate()
  }, [error.property, idPrefix, navigation, onNavigate])

  return (
    <button type="button" className={styles['errorItem']} onClick={handleClick}>
      <CircleAlert className={styles['errorIcon']} />
      <span className={styles['errorMessage']}>
        <ErrorBreadcrumbs property={error.property} schema={schema} />
        <span className={styles['errorText']}>
          {error.message || 'Invalid value'}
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
  return (
    <ul className={styles['errorList']}>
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

  const handleNavigate = useCallback(() => {
    setOpen(false)
  }, [])
  const { translateString } = registry

  const triggerProps = useMemo(
    () => ({
      className: styles['triggerButton'],
      'aria-label': translateString(TranslatableString.ErrorsLabel),
    }),
    [translateString],
  )

  if (!errorsContext || errorsContext.errors.length === 0) {
    return null
  }

  const { errors, idPrefix, schema } = errorsContext

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      triggerProps={triggerProps}
      trigger={<TriangleAlert className={styles['triggerIcon']} />}
      title={translateString(TranslatableString.ErrorsLabel)}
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
export function ErrorListTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ errors, schema, registry }: ErrorListProps<T, S, F>) {
  const errorsContext = useErrorsOptional()
  const idPrefix = registry.globalFormOptions.idPrefix
  const { setErrors, setIdPrefix, setSchema } = errorsContext ?? {}

  useEffect(() => {
    setErrors?.(errors)
    setIdPrefix?.(idPrefix)
    setSchema?.(schema)
  }, [errors, idPrefix, schema, setErrors, setIdPrefix, setSchema])

  useEffect(() => {
    return () => {
      setErrors?.([])
    }
  }, [setErrors])

  // This template doesn't render anything - the UI is in ErrorsPopoverTrigger
  return null
}
