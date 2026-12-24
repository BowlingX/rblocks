'use client'

import { useCallback, useRef, useState } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'
import type { CreatedNode } from '#cms/tree-core'
import type { CreatePageInput } from '#gql/graphql.js'

import { SLUG_FIELD_BY_CODE } from '#editor/create-node'
import { parentIdOf } from '#editor/tree-location'
import { ErrorCode } from '#errors'
import {
  fieldErrorSchema,
  useErrorSchema,
  useFormSubmitState,
} from '#ui/form/json-form'

import type { DetailsFormData } from './details-schema.js'
import type { DocumentStart } from './start-source.js'
import type { PropertyValues, StartProperties } from './use-start-properties.js'

import {
  type SlugTarget,
  useSlugPreflight,
  useSlugProblemMessage,
} from './slug-check.js'

export type CreateDocument = (input: CreatePageInput) => Promise<CreatedNode>

/** The details field a refusal is about. */
const FIELD_BY_CODE: Partial<Record<ErrorCode, 'slug' | 'parent'>> = {
  ...SLUG_FIELD_BY_CODE,
  [ErrorCode.TreeParentMissing]: 'parent',
  [ErrorCode.InvalidTreeParent]: 'parent',
}

const detailsFieldOf = (path: string) =>
  path === 'templateId' ? 'start' : path

const slugTargetOf = ({ slug, parent }: DetailsFormData): SlugTarget => ({
  slug: slug ?? '',
  parentId: parentIdOf(parent),
})

/** Turns a refused slug, location or start into errors of the details form. */
function useDetailsIssues(tree: WorkspaceKind) {
  const preflight = useSlugPreflight(tree)
  const problemMessage = useSlugProblemMessage()
  const toErrorSchema = useErrorSchema(FIELD_BY_CODE, detailsFieldOf)

  const checkSlug = useCallback(
    async (target: SlugTarget) => {
      const check = await preflight(target)
      if (!check?.problem) return null
      return fieldErrorSchema(
        problemMessage(check) ?? '',
        FIELD_BY_CODE[check.problem],
      )
    },
    [preflight, problemMessage],
  )

  const issueOfError = useCallback(
    async (error: unknown, target: SlugTarget) => {
      const issue: ErrorSchema<DetailsFormData> = toErrorSchema(error)
      if (issue.slug) {
        // The mutation only says that a slug is refused; the check knows who holds it.
        try {
          return (await checkSlug(target)) ?? issue
        } catch {
          return issue
        }
      }
      return issue.parent || issue.start ? issue : null
    },
    [toErrorSchema, checkSlug],
  )

  return { checkSlug, issueOfError }
}

interface CreateStepsOptions {
  tree: WorkspaceKind
  details: DetailsFormData
  start: DocumentStart | null
  properties: StartProperties | null
  reload: (() => Promise<unknown>) | null
  singlePage: boolean
  values: PropertyValues
  createFailed: MessageDescriptor
  onCreate: CreateDocument
  onCreated: (node: CreatedNode) => void
}

type CreatePage = 'details' | 'properties'

/** Steps through details and properties; a refused slug, location or start leads back to the details. */
export function useCreateSteps({
  tree,
  details,
  start,
  properties,
  reload,
  singlePage,
  values,
  createFailed,
  onCreate,
  onCreated,
}: CreateStepsOptions) {
  const intl = useIntl()
  const [page, setPage] = useState<CreatePage>('details')
  const edits = useRef(0)
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()
  const { checkSlug, issueOfError } = useDetailsIssues(tree)

  const run = useCallback(
    async (step: () => Promise<void>) => {
      setSubmitting(true)
      try {
        await step()
      } catch (error) {
        const issue = await issueOfError(error, slugTargetOf(details))
        if (issue) setPage('details')
        setExtraErrors(
          issue ?? fieldErrorSchema(intl.formatMessage(createFailed)),
        )
      } finally {
        setSubmitting(false)
      }
    },
    [issueOfError, details, intl, createFailed, setExtraErrors, setSubmitting],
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
        if (singlePage) return create()
        const asked = edits.current
        await reload?.()
        const issue = await checkSlug(slugTargetOf(details))
        if (edits.current !== asked) return
        if (issue) setExtraErrors(issue)
        else setPage('properties')
      }),
    [run, checkSlug, details, reload, singlePage, create, setExtraErrors],
  )
  const submitProperties = useCallback(() => run(create), [run, create])
  const back = useCallback(() => {
    setPage('details')
    clearExtraErrors()
  }, [clearExtraErrors])
  /** An answer still out is about what was typed before. */
  const editDetails = useCallback(() => {
    edits.current += 1
    back()
  }, [back])

  const shownPage = properties ? page : 'details'
  const errors: Partial<Record<CreatePage, typeof extraErrors>> = {
    [shownPage]: extraErrors,
  }
  return {
    page: shownPage,
    submitting,
    errors,
    clearExtraErrors,
    submitDetails,
    submitProperties,
    back,
    editDetails,
  }
}
