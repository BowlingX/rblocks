import { getSchema } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { prosemirrorJSONToYXmlFragment } from 'y-prosemirror';
import type * as Y from 'yjs';

/**
 * ProseMirror schema used for rich text conversion.
 * Matches the schema used in the renderer.
 */
const extensions = [
  StarterKit.configure({
    undoRedo: false,
  }),
];

const pmSchema = getSchema(extensions);

/**
 * ProseMirror document JSON structure.
 */
export interface ProseMirrorDoc {
  type: 'doc';
  content: ProseMirrorNode[];
}

export interface ProseMirrorNode {
  type: string;
  content?: ProseMirrorContent[];
  attrs?: Record<string, unknown>;
  text?: string;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
}

export interface ProseMirrorContent {
  type: string;
  text?: string;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
}

/**
 * Write ProseMirror JSON content to a Y.XmlFragment.
 * This clears the existing content and writes the new content.
 */
export function writeRichTextContent(
  fragment: Y.XmlFragment,
  content: ProseMirrorDoc,
  ydoc: Y.Doc,
): void {
  ydoc.transact(() => {
    // Clear existing content
    while (fragment.length > 0) {
      fragment.delete(0, 1);
    }

    // Convert and write new content
    prosemirrorJSONToYXmlFragment(pmSchema, content, fragment);
  });
}

/**
 * Create a simple paragraph document from plain text.
 */
export function textToProseMirrorDoc(text: string): ProseMirrorDoc {
  const paragraphs = text.split('\n\n');

  return {
    type: 'doc',
    content: paragraphs.map((para) => ({
      type: 'paragraph',
      content: para ? [{ type: 'text', text: para }] : [],
    })),
  };
}

/**
 * Create a document with formatted text.
 */
export function createFormattedDoc(
  blocks: Array<{
    type: 'paragraph' | 'heading';
    level?: number;
    content: Array<{
      text: string;
      bold?: boolean;
      italic?: boolean;
      code?: boolean;
    }>;
  }>,
): ProseMirrorDoc {
  return {
    type: 'doc',
    content: blocks.map((block) => {
      const content: ProseMirrorContent[] = block.content.map((item) => {
        const marks: Array<{ type: string }> = [];
        if (item.bold) marks.push({ type: 'bold' });
        if (item.italic) marks.push({ type: 'italic' });
        if (item.code) marks.push({ type: 'code' });

        return {
          type: 'text',
          text: item.text,
          ...(marks.length > 0 && { marks }),
        };
      });

      if (block.type === 'heading') {
        return {
          type: 'heading',
          attrs: { level: block.level ?? 1 },
          content,
        };
      }

      return {
        type: 'paragraph',
        content,
      };
    }),
  };
}
