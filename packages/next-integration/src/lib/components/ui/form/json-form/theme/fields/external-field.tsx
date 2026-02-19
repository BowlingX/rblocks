'use client'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'
import { Loader2, RefreshCw, TriangleAlert } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { IconButton } from '@/lib/components/ui/icon-button'
import { Tooltip } from '@/lib/components/ui/tooltip'
import { useExternalDataContext } from '../external-data-context'
import styles from './external-field.module.css'

function idToFieldPath(id: string) {
  return id.replace(/^root_/, '').replace(/_/g, '.')
}

export function ExternalField<T = unknown, S extends RJSFSchema = RJSFSchema>(
  props: FieldProps<T, S>,
) {
  const { schema, uiSchema, formData, registry, fieldPathId, onChange, name } =
    props

  const id = fieldPathId.$id
  const fieldPath = idToFieldPath(id)

  const externalCtx = useExternalDataContext()
  const entry = externalCtx?.getFieldEntry(fieldPath)

  const handleRefresh = useCallback(() => {
    externalCtx?.refreshField(fieldPath)
  }, [externalCtx, fieldPath])

  const { SchemaField } = registry.fields

  const fieldSchema = useMemo(() => {
    const s = { ...schema }
    delete s.title
    return s
  }, [schema])

  const fieldUiSchema = useMemo(
    () => ({
      ...uiSchema,
      'ui:field': undefined,
      'ui:options': undefined,
    }),
    [uiSchema],
  )

  const title = schema.title ?? uiSchema?.['ui:title'] ?? name

  const isLoading = entry?.status === 'loading'
  const isError = entry?.status === 'error'
  const isStale =
    entry?.status === 'resolved' && JSON.stringify(formData) !== entry.inputKey

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <span className={styles.title}>{title}</span>
        <div className={styles.actions}>
          {isLoading && (
            <Loader2 className={styles.spinner} aria-label="Loading" />
          )}
          {isError && (
            <Tooltip
              trigger={
                <TriangleAlert
                  className={styles.errorIcon}
                  aria-label="Error"
                />
              }
            >
              {entry?.error instanceof Error
                ? entry.error.message
                : 'Failed to load'}
            </Tooltip>
          )}
          {isStale && !isLoading && (
            <span className={styles.staleBadge}>Stale</span>
          )}
          {externalCtx && (
            <IconButton
              aria-label="Refresh external data"
              size="sm"
              variant="ghost"
              onClick={handleRefresh}
              disabled={isLoading}
            >
              <RefreshCw />
            </IconButton>
          )}
        </div>
      </div>
      <SchemaField
        {...props}
        schema={fieldSchema as S}
        uiSchema={fieldUiSchema}
        formData={formData}
        onChange={onChange}
      />
    </div>
  )
}
