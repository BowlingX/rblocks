'use client';

import { HocuspocusProvider } from '@hocuspocus/provider';
import type { JSONContent } from '@tiptap/core';

import Collaboration from '@tiptap/extension-collaboration';
import { EditorContent, useEditor } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { StarterKit } from '@tiptap/starter-kit';
import { renderToReactElement } from '@tiptap/static-renderer/pm/react';
import {
  createContext,
  type PropsWithChildren,
  use,
  useEffect,
  useRef,
  useState,
} from 'react';
import { yXmlFragmentToProseMirrorRootNode } from 'y-prosemirror';
import * as Y from 'yjs';
import { createParagraphRenderer } from '@/lib/components/editor/tiptap/components/ParagraphRenderer';
import styles from './styles.module.css';

const DocumentContext = createContext<{
  document: Y.Doc | null;
  provider: HocuspocusProvider | null;
  synced: boolean;
} | null>(null);

export const useDocument = () => {
  const ctx = use(DocumentContext);

  if (!ctx?.document) throw new Error('No document context');

  return ctx;
};

/** Returns the HocuspocusProvider if available, or null. */
export const useDocumentProvider = () => {
  const ctx = use(DocumentContext);
  return ctx?.provider ?? null;
};

type Props = PropsWithChildren & {
  id: string;
};

export const TestHocuspocus = ({ children, id }: Props) => {
  const document = useRef(new Y.Doc());
  const [synced, setSynced] = useState(false);
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null);

  useEffect(() => {
    const p = new HocuspocusProvider({
      url: `ws://${location.hostname}:9001`,
      name: id || crypto.randomUUID(),
      document: document.current,
      onSynced: () => {
        setSynced(true);
      },
    });
    setProvider(p);
    return () => {
      p.detach();
      setProvider(null);
    };
  }, [id]);

  return (
    <DocumentContext.Provider
      value={{ document: document.current, provider, synced }}
    >
      {children}
    </DocumentContext.Provider>
  );
};

export const DocumentConsumer = () => {
  const doc = useDocument();
  const [json, setJson] = useState<null | JSONContent>(null);
  const extensions = [
    StarterKit.configure({
      undoRedo: false,
    }),
    Collaboration.configure({
      fragment: doc.document?.getXmlFragment('text'),
    }),
  ];
  const editor = useEditor({
    immediatelyRender: false,
    extensions,
  });

  useEffect(() => {
    const fragment = doc.document?.getXmlFragment('text');

    const onChange = () => {
      if (editor && fragment) {
        setJson(
          yXmlFragmentToProseMirrorRootNode(fragment, editor.schema).toJSON(),
        );
      }
    };
    fragment?.observeDeep(onChange);
    return () => {
      fragment?.unobserveDeep(onChange);
    };
  }, [doc, editor]);

  if (!editor) {
    return null;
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
                paragraph: createParagraphRenderer(),
              },
            },
            content: json,
            extensions,
          })}
        </div>
      )}
    </>
  );
};
