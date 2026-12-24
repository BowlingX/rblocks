'use client'

import { useCallback, useState } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'
import type { CreatedNode } from '#cms/tree-core'

import { parentIdOf } from '#editor/tree-location'
import { ErrorCode } from '#errors'
import { errorMessages } from '#errors/error-messages.js'
import { extractErrorCode } from '#errors/extract-error-code.js'
import { fieldErrorSchema } from '#ui/form/json-form'

import type { DetailsFormData } from './details-schema.js'
import type { DocumentStart } from './start-source.js'
import type { PropertyValues, StartProperties } from './use-start-properties.js'

import {
  type SlugCheck,
  type SlugTarget,
  useSlugPreflight,
  useSlugProblemMessage,
} from './slug-check.js'

/** What a create mutation takes; a symbol has neither a start nor properties. */
export interface NewDocumentInput {
  name: string
  slug: string
  parentId: string | null
  type?: string
  templateId?: string
  properties?: PropertyValues
  fields?: string[]
}

export type CreateDocument = (input: NewDocumentInput) => Promise<CreatedNode>

/** The details field a refusal is about. */
const FIELD_BY_CODE: Partial<Record<ErrorCode, 'slug' | 'parent'>> = {
  [ErrorCode.SlugConflict]: 'slug',
  [ErrorCode.InvalidSlug]: 'slug',
  [ErrorCode.HomepageNesting]: 'slug',
  [ErrorCode.HomepageTaken]: 'slug',
  [ErrorCode.TreeParentMissing]: 'parent',
  [ErrorCode.InvalidTreeParent]: 'parent',
}

const slugTargetOf = ({ slug, parent }: DetailsFormData): SlugTarget => ({
  slug: slug ?? '',
  parentId: parentIdOf(parent),
})

/** Turns a refused slug or location into errors of the details form. */
function useDetailsIssues(tree: WorkspaceKind) {
  const intl = useIntl()
  const preflight = useSlugPreflight(tree)
  const problemMessage = useSlugProblemMessage()

  const issueOfCheck = useCallback(
    (check: SlugCheck | null) => {
      if (!check?.problem) return null
      return fieldErrorSchema(
        problemMessage(check) ?? '',
        FIELD_BY_CODE[check.problem],
      )
    },
    [problemMessage],
  )

  /** The mutation only says that a slug is refused; the check knows who holds it. */
  const checkAgain = useCallback(
    async (target: SlugTarget) => {
      try {
        return issueOfCheck(await preflight(target))
      } catch {
        return null
      }
    },
    [issueOfCheck, preflight],
  )

  const issueOfError = useCallback(
    async (error: unknown, target: SlugTarget) => {
      const code = extractErrorCode(error)
      const field = code && FIELD_BY_CODE[code]
      if (!field) return null
      const named = field === 'slug' ? await checkAgain(target) : null
      return (
        named ??
        fieldErrorSchema(intl.formatMessage(errorMessages[code]), field)
      )
    },
    [intl, checkAgain],
  )

  return { preflight, issueOfCheck, issueOfError }
}

interface CreateStepsOptions {
  tree: WorkspaceKind
  details: DetailsFormData
  start: DocumentStart | null
  properties: StartProperties | null
  values: PropertyValues
  createFailed: MessageDescriptor
  onCreate: CreateDocument
  onCreated: (node: CreatedNode) => void
}

type CreatePage = 'details' | 'properties'

/** Steps through details and properties; a refused slug or location leads back to the details. */
export function useCreateSteps({
  tree,
  details,
  start,
  properties,
  values,
  createFailed,
  onCreate,
  onCreated,
}: CreateStepsOptions) {
  const intl = useIntl()
  const [page, setPage] = useState<CreatePage>('details')
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<
    Partial<Record<CreatePage, ErrorSchema<unknown>>>
  >({})
  const { preflight, issueOfCheck, issueOfError } = useDetailsIssues(tree)

  const clearErrors = useCallback(
    () =>
      setErrors((current) =>
        current.details || current.properties ? {} : current,
      ),
    [],
  )

  const run = useCallback(
    async (step: () => Promise<void>) => {
      setSubmitting(true)
      setErrors({})
      try {
        await step()
      } catch (error) {
        const issue = await issueOfError(error, slugTargetOf(details))
        if (issue) setPage('details')
        setErrors(
          issue
            ? { details: issue }
            : { [page]: fieldErrorSchema(intl.formatMessage(createFailed)) },
        )
      } finally {
        setSubmitting(false)
      }
    },
    [issueOfError, details, page, intl, createFailed],
  )

  const create = useCallback(async () => {
    const node = await onCreate({
      name: details.name.trim(),
      ...slugTargetOf(details),
      ...start,
      ...(properties && { properties: values, fields: properties.fields }),
    })
    onCreated(node)
  }, [onCreate, details, start, properties, values, onCreated])

  const submitDetails = useCallback(
    () =>
      run(async () => {
        const issue = issueOfCheck(await preflight(slugTargetOf(details)))
        if (issue) setErrors({ details: issue })
        else if (properties) setPage('properties')
        else await create()
      }),
    [run, issueOfCheck, preflight, details, properties, create],
  )
  const submitProperties = useCallback(() => run(create), [run, create])
  const back = useCallback(() => setPage('details'), [])

  return {
    page,
    submitting,
    errors,
    clearErrors,
    submitDetails,
    submitProperties,
    back,
  }
}
