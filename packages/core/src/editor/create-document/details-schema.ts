import type { IntlShape } from 'react-intl'

import { nodeNameField, slugField } from '#editor/create-node'
import { locationField } from '#editor/tree-location'
import { defineComponent, field } from '#schema'

import { messages } from './create-document.lang.js'
import { documentStartField } from './document-start-control.js'

export interface DetailsFormData {
  name: string
  /** Row id of the parent, or the root option. */
  parent: string
  slug?: string
  /** Node id in the start tree; absent without a choice. */
  start?: string
}

export interface DetailsOptions {
  /** An empty slug is allowed and creates the homepage. */
  homepage: boolean
  /** Asks what the document starts from. */
  starts: boolean
}

export function buildDetailsDefinition(
  intl: IntlShape,
  { homepage, starts }: DetailsOptions,
) {
  const fields = {
    name: nodeNameField(intl),
    parent: locationField(intl),
    slug: slugField(intl, {
      allowEmpty: homepage,
      placeholder: intl.formatMessage(
        homepage ? messages.slugHomepagePlaceholder : messages.slugPlaceholder,
      ),
    }),
  }
  return defineComponent({
    type: 'createDocument',
    props: field.object(
      starts ? { ...fields, start: documentStartField(intl) } : fields,
    ),
  })
}
