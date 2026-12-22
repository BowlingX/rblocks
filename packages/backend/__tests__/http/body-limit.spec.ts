import { expect, test } from 'vitest'

import { MAX_BODY_BYTES } from '#lib/body-limit.js'

import {
  authedPost,
  postGraphQL,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const padding = 'x'.repeat(MAX_BODY_BYTES)

test('refuses a large auth request', async () => {
  const origin = 'http://localhost:3000'
  const response = await authedPost(
    new Headers({ origin }),
    '/api/auth/sign-in/email',
    { email: 'someone@example.com', password: padding },
  )
  expect(response.status).toBe(413)
  expect(response.headers.get('access-control-allow-origin')).toBe(origin)
})

test('takes a large GraphQL request only with a credential', async () => {
  const request = { query: '{ __typename }', variables: { padding } }

  const anonymous = await postGraphQL(request)
  expect(anonymous.status).toBe(413)

  const { headers } = await signedInUser('large-request')
  const signedIn = await postGraphQL({ ...request, headers })
  expect(await signedIn.json()).toMatchObject({
    data: { __typename: 'Query' },
  })
})
