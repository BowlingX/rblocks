import { useCallback, useEffect, useRef, useState } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { File, FolderPlus, Plus, Trash2 } from 'lucide-react'

import { Tree } from '#ui/tree'

import { type DocumentTreeNode, useDocumentTree } from './use-document-tree.js'

const API_URL = 'http://localhost:9005'

async function ensureAuthSession() {
  const email = 'storybook-dev@example.com'
  const password = 'storybook-dev-password'
  const name = 'Storybook Dev'

  await fetch(`${API_URL}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name }),
    credentials: 'include',
  })

  await fetch(`${API_URL}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    credentials: 'include',
  })
}

function createApolloClient() {
  return new ApolloClient({
    link: new HttpLink({
      uri: `${API_URL}/api/graphql`,
      credentials: 'include',
    }),
    cache: new InMemoryCache({
      typePolicies: {
        DocumentTree: {
          keyFields: ['rowId'],
        },
      },
    }),
  })
}

const getNodeLabel = (node: DocumentTreeNode) => node.slug
const getNodeIcon = () => <File size={14} />
const uniqueSlug = (prefix: string) =>
  `${prefix}-${crypto.randomUUID().slice(0, 6)}`

function DocumentTreeView() {
  const tree = useDocumentTree()
  const treeRef = useRef(tree)
  treeRef.current = tree

  const [selectedId, setSelectedId] = useState<string | null>(null)

  const handleAddRootNode = useCallback(() => {
    treeRef.current.addNode(null, uniqueSlug('page'))
  }, [])

  const canDrag = useCallback(
    (node: DocumentTreeNode) => !treeRef.current.isPending(node.id),
    [],
  )

  const handleDrop = useCallback(
    (...args: Parameters<typeof tree.handleDrop>) =>
      treeRef.current.handleDrop(...args),
    [],
  )

  const renderNodeActions = useCallback((nodeId: string) => {
    const { addNode, deleteNode, isPending } = treeRef.current
    const disabled = isPending(nodeId)
    return (
      <div style={{ display: 'flex', gap: 2, opacity: disabled ? 0.3 : 1 }}>
        <button
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation()
            addNode(nodeId, uniqueSlug('child'))
          }}
          style={{
            background: 'none',
            border: 'none',
            cursor: disabled ? 'default' : 'pointer',
            padding: 2,
          }}
        >
          <FolderPlus size={12} />
        </button>
        <button
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation()
            deleteNode(nodeId)
          }}
          style={{
            background: 'none',
            border: 'none',
            cursor: disabled ? 'default' : 'pointer',
            padding: 2,
          }}
        >
          <Trash2 size={12} />
        </button>
      </div>
    )
  }, [])

  if (tree.loading && !tree.dataSource) {
    return <div>Loading tree...</div>
  }

  if (!tree.dataSource) {
    return <div>No tree data</div>
  }

  return (
    <div style={{ height: 500, width: 350 }}>
      <div style={{ marginBottom: 8 }}>
        <button
          onClick={handleAddRootNode}
          style={{ display: 'flex', alignItems: 'center', gap: 4 }}
        >
          <Plus size={14} /> Add root node
        </button>
      </div>
      <Tree
        dataSource={tree.dataSource}
        getNodeLabel={getNodeLabel}
        getNodeIcon={getNodeIcon}
        selectedId={selectedId}
        onSelectChange={setSelectedId}
        enableDragDrop
        canDrag={canDrag}
        onDrop={handleDrop}
        renderNodeActions={renderNodeActions}
      />
    </div>
  )
}

function ApolloTreeWrapper() {
  const [client, setClient] = useState<ApolloClient | null>(null)

  useEffect(() => {
    ensureAuthSession().then(() => {
      setClient(createApolloClient())
    })
  }, [])

  if (!client) return <div>Authenticating...</div>

  return (
    <ApolloProvider client={client}>
      <DocumentTreeView />
    </ApolloProvider>
  )
}

const meta: Meta = {
  title: 'CMS/DocumentTree',
  parameters: {
    layout: 'padded',
  },
}

export default meta
type Story = StoryObj

export const Default: Story = {
  render: () => <ApolloTreeWrapper />,
}
