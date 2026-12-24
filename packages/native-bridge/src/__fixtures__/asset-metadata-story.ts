import { expect, waitFor } from 'storybook/test'
import * as z from 'zod'

import type { NativePeer } from './native-peer.js'

/** The site's own asset metadata of the stories: a credit that must not be empty. */
export const ASSET_METADATA = z.object({ credit: z.string().min(1) })

const SCHEMA = { kind: 'assetMetadata' } as const

/** Describes and validates `ASSET_METADATA` as native does, then expects the site to say it changed and describe the form in German once native switched the language. */
export async function expectAssetMetadataAnswers(peer: NativePeer) {
  expect(
    await peer.client.request('forms.describe', { schema: SCHEMA }),
  ).toMatchObject({
    form: {
      jsonSchema: {
        properties: { credit: { type: 'string', minLength: 1 } },
      },
    },
    locale: 'en',
  })
  const { issues } = await peer.client.request('forms.parse', {
    schema: SCHEMA,
    value: { credit: '' },
  })
  expect(issues).toEqual([expect.objectContaining({ path: ['credit'] })])
  await peer.client.request('configure', {
    ...peer.configuration,
    locale: 'de-DE',
  })
  await waitFor(() =>
    expect(peer.all('site.changed')).toEqual([
      { revision: 'v1:story', locale: 'de' },
    ]),
  )
  expect(
    await peer.client.request('forms.describe', { schema: SCHEMA }),
  ).toMatchObject({ locale: 'de' })
}
