// =============================================================================
// MOCK PAGE CONTENT (for testing)
// =============================================================================

import React from 'react'

export function MockHeadline({ nodeId }: { nodeId: string }) {
  return (
    <h1
      data-node-id={nodeId}
      data-node-type="headline"
      style={{ margin: 0, padding: '16px', fontSize: '2rem' }}
    >
      Welcome to My Page
    </h1>
  )
}

export function MockCard({
  nodeId,
  children,
}: {
  nodeId: string
  children?: React.ReactNode
}) {
  return (
    <div
      data-node-id={nodeId}
      data-node-type="card"
      data-accepts-children="true"
      style={{
        padding: '16px',
        border: '1px solid #ddd',
        borderRadius: '8px',
        background: '#fafafa',
      }}
    >
      {children}
    </div>
  )
}

export function MockText({
  nodeId,
  children,
}: {
  nodeId: string
  children: string
}) {
  return (
    <p data-node-id={nodeId} data-node-type="text" style={{ margin: 0 }}>
      {children}
    </p>
  )
}

export function MockGrid({
  nodeId,
  children,
}: {
  nodeId: string
  children?: React.ReactNode
}) {
  return (
    <div
      data-node-id={nodeId}
      data-node-type="grid"
      data-accepts-children="true"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '16px',
        padding: '16px',
      }}
    >
      {children}
    </div>
  )
}

export function MockRow({
  nodeId,
  children,
}: {
  nodeId: string
  children?: React.ReactNode
}) {
  return (
    <div
      data-node-id={nodeId}
      data-node-type="row"
      data-accepts-children="true"
      style={{
        display: 'flex',
        flexDirection: 'row',
        gap: '16px',
        padding: '16px',
      }}
    >
      {children}
    </div>
  )
}

export function PageContent1() {
  return (
    <div
      data-node-id="root-1"
      data-node-type="root"
      data-accepts-children="true"
      style={{ fontFamily: 'system-ui, sans-serif' }}
    >
      <MockHeadline nodeId="headline-1" />
      <MockRow nodeId="row-1">
        <MockCard nodeId="card-row-1">
          <MockText nodeId="text-row-1">Row card 1</MockText>
        </MockCard>
        <MockCard nodeId="card-row-2">
          <MockText nodeId="text-row-2">Row card 2</MockText>
        </MockCard>
      </MockRow>
      <MockGrid nodeId="grid-1">
        <MockCard nodeId="card-1">
          <MockText nodeId="text-1">First card</MockText>
        </MockCard>
        <MockCard nodeId="card-2">
          <MockText nodeId="text-2">Second card</MockText>
        </MockCard>
      </MockGrid>
    </div>
  )
}

export function PageContent2() {
  return (
    <div
      data-node-id="root-2"
      data-node-type="root"
      data-accepts-children="true"
      style={{ fontFamily: 'system-ui, sans-serif' }}
    >
      <MockHeadline nodeId="headline-2" />
      <MockCard nodeId="card-a">
        <MockText nodeId="text-a">Card A content</MockText>
      </MockCard>
      <MockCard nodeId="card-b">
        <MockText nodeId="text-b">Card B content</MockText>
      </MockCard>
    </div>
  )
}
