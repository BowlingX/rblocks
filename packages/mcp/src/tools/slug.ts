import {
  PAGE_SLUG_PATTERN,
  SLUG_PATTERN,
} from '@rblocks/core/internal/cms/tree-core/slug-pattern.js'
import * as z from 'zod'

export { SLUG_PATTERN }

export const SLUG_DESCRIPTION =
  'URL-friendly identifier, unique among siblings. Lowercase alphanumerics plus . _ ~ -, starting and ending alphanumeric.'

/** A slug, or empty for the homepage (root pages only; callers enforce the root). */
export const pageSlugSchema = z.string().regex(PAGE_SLUG_PATTERN)

export const HOMEPAGE_SLUG_RULE =
  'Only a root page can take an empty slug; it becomes the homepage.'
