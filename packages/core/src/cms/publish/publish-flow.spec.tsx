import { Profiler } from 'react'

import { ApolloClient, ApolloLink } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { MockLink, MockSubscriptionLink } from '@apollo/client/testing'
import { render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { createCmsCache } from '#cms/apollo'
import { SocketReconnectedContext } from '#cms/apollo/socket-reconnected.js'

import { DraftPublishQuery, LatestSubmittedPublishQuery } from './operations.js'
import { PublishFlow } from './publish-flow.js'
import { DRAFT_PUBLISH_VARS } from './use-draft-publish-ops.js'

function publish(rowId: string, submittedAt: string, status = 'applied') {
  return {
    __typename: 'Publish' as const,
    rowId,
    status,
    errorReason: null,
    submittedAt,
  }
}

const draftMock: MockLink.MockedResponse = {
  request: { query: DraftPublishQuery, variables: DRAFT_PUBLISH_VARS },
  result: { data: { draftPublish: null } },
}

function latestMock(rowId: string, submittedAt: string) {
  return {
    request: { query: LatestSubmittedPublishQuery },
    result: { data: { latestSubmittedPublish: publish(rowId, submittedAt) } },
  }
}

function renderFlow(mocks: MockLink.MockedResponse[]) {
  const publishChanged = new MockSubscriptionLink()
  const client = new ApolloClient({
    link: ApolloLink.split(
      ({ operationName }) => operationName === 'PublishChanged',
      publishChanged,
      ApolloLink.split(
        ({ operationName }) => operationName === 'PublishOperationChanged',
        new MockSubscriptionLink(),
        new MockLink(mocks, { defaultOptions: { delay: 0 } }),
      ),
    ),
    cache: createCmsCache(),
  })
  let reconnect = () => {}
  const onReconnect = (listener: () => void) => {
    reconnect = listener
    return () => {}
  }
  let commits = 0
  render(
    <ApolloProvider client={client}>
      <SocketReconnectedContext value={onReconnect}>
        <Profiler id="publish-flow" onRender={() => (commits += 1)}>
          <PublishFlow enabled>{null}</PublishFlow>
        </Profiler>
      </SocketReconnectedContext>
    </ApolloProvider>,
  )
  const latest = () =>
    client.readQuery({ query: LatestSubmittedPublishQuery })
      ?.latestSubmittedPublish
  const emit = (rowId: string, submittedAt: string, status?: string) =>
    publishChanged.simulateResult({
      result: {
        data: {
          publishChanged: {
            __typename: 'PublishChangedPayload',
            event: 'update',
            publish: publish(rowId, submittedAt, status),
          },
        },
      },
    })
  return {
    client,
    latest,
    emit,
    reconnect: () => reconnect(),
    commits: () => commits,
  }
}

describe('PublishFlow', () => {
  it('loads the draft and the latest publish without re-rendering on their results', async () => {
    const flow = renderFlow([draftMock, latestMock('p1', '2026-01-02')])

    await waitFor(() => expect(flow.latest()?.rowId).toBe('p1'))
    expect(
      flow.client.readQuery({
        query: DraftPublishQuery,
        variables: DRAFT_PUBLISH_VARS,
      }),
    ).toEqual({ draftPublish: null })
    expect(flow.commits()).toBe(1)
  })

  it('follows publish events but ignores an older submit of another publish', async () => {
    const flow = renderFlow([draftMock, latestMock('p1', '2026-01-02')])
    await waitFor(() => expect(flow.latest()?.rowId).toBe('p1'))

    flow.emit('p2', '2026-01-03')
    await waitFor(() => expect(flow.latest()?.rowId).toBe('p2'))

    flow.emit('p3', '2026-01-01')
    flow.emit('p2', '2026-01-03', 'failed')
    await waitFor(() => expect(flow.latest()?.status).toBe('failed'))
    expect(flow.latest()?.rowId).toBe('p2')
  })

  it('refetches the latest publish after the socket reconnects', async () => {
    const flow = renderFlow([
      draftMock,
      latestMock('p1', '2026-01-02'),
      draftMock,
      latestMock('p9', '2026-01-09'),
    ])
    await waitFor(() => expect(flow.latest()?.rowId).toBe('p1'))

    flow.reconnect()

    await waitFor(() => expect(flow.latest()?.rowId).toBe('p9'))
  })
})
