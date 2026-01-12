'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'

import Collaboration from '@tiptap/extension-collaboration'
import {
  renderToReactElement,
  mapAttrsToHTMLAttributes,
} from '@tiptap/static-renderer/pm/react'
import { Node } from '@tiptap/pm/model'

import { StarterKit } from '@tiptap/starter-kit'
import { HocuspocusProvider } from '@hocuspocus/provider'
import {
  createContext,
  PropsWithChildren,
  useEffect,
  useRef,
  use,
  useState,
  ReactNode,
} from 'react'
import * as Y from 'yjs'
import { yXmlFragmentToProseMirrorRootNode } from 'y-prosemirror'
import type { JSONContent } from '@tiptap/core'
import styles from './styles.module.css'

const DocumentContext = createContext<{
  document: Y.Doc | null
  synced: boolean
} | null>(null)

export const useDocument = () => {
  const ctx = use(DocumentContext)

  if (!ctx?.document) throw new Error('No document context')

  return ctx
}

type Props = PropsWithChildren & {
  id: string
}

/**
 * Custom paragraph renderer that handles empty paragraphs and trailing line breaks.
 *
 * This addresses the TipTap issue where empty paragraphs in the editor contain <br> tags
 * for visual height, but getHTML() doesn't include them, causing visual discrepancies.
 *
 * @see https://github.com/ueberdosis/tiptap/issues/412
 */
const ParagraphRenderer = ({
  children,
  node,
}: {
  children?: ReactNode
  node: Node
}) => {
  const childArray = Array.isArray(children)
    ? children
    : children
      ? [children]
      : []

  const isEmpty = childArray.length === 0

  const lastChild = childArray[childArray.length - 1]
  const lastChildIsBr =
    lastChild &&
    typeof lastChild === 'object' &&
    'props' in lastChild &&
    lastChild.props?.node?.type?.name === 'hardBreak'

  const { key, ...attributes } = mapAttrsToHTMLAttributes(node.attrs)
  return (
    <p key={key} {...attributes}>
      {children}
      {(lastChildIsBr || isEmpty) && (
        <br className="ProseMirror-trailingBreak" />
      )}
    </p>
  )
}

export const TestHocuspocus = ({ children, id }: Props) => {
  const document = useRef(new Y.Doc())
  const [synced, setSynced] = useState(false)

  useEffect(() => {
    const provider = new HocuspocusProvider({
      url: `ws://${location.hostname}:9000`,
      name: id || crypto.randomUUID(),
      document: document.current,
      onSynced: () => {
        setSynced(true)
      },
    })
    return () => {
      provider.detach()
    }
  }, [id])

  return (
    <DocumentContext.Provider value={{ document: document.current, synced }}>
      {children}
    </DocumentContext.Provider>
  )
}

export const DocumentConsumer = () => {
  const doc = useDocument()
  const [json, setJson] = useState<null | JSONContent>(null)
  const extensions = [
    StarterKit.configure({
      undoRedo: false,
    }),
    Collaboration.configure({
      fragment: doc.getXmlFragment('text'),
    }),
  ]
  const editor = useEditor({
    immediatelyRender: false,
    extensions,
  })

  useEffect(() => {
    const fragment = doc.getXmlFragment('text')

    const onChange = () => {
      if (editor) {
        setJson(
          yXmlFragmentToProseMirrorRootNode(fragment, editor.schema).toJSON(),
        )
      }
    }
    fragment.observeDeep(onChange)
    return () => {
      fragment.unobserveDeep(onChange)
    }
  }, [doc, editor])

  if (!editor) {
    return null
  }
  return (
    <>
      <EditorContent className={styles.editor} editor={editor} />
      <BubbleMenu editor={editor}>
        <div className="bubble-menu">
          <button
            onClick={() => editor.chain().focus().toggleBold().run()}
            type="button"
          >
            Bold
          </button>
        </div>
      </BubbleMenu>
      {json && (
        <div className={styles.text}>
          {renderToReactElement({
            options: {
              nodeMapping: {
                paragraph: ParagraphRenderer,
              },
            },
            content: json,
            extensions,
          })}
        </div>
      )}
    </>
  )
}
