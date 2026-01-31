import { Node as TiptapNode } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import clsx from 'clsx';
import type { RichTextNodeClasses, SingleBlockConfig } from '@/lib/schema/cms';
import proseStyles from './components/prose.module.css';
import extensionStyles from './extensions.module.css';

/**
 * Creates an inline span node for inline-only richtext fields.
 * Renders as a <span> and only allows inline content (text with marks).
 */
export function createInlineSpanNode(className?: string) {
  return TiptapNode.create({
    name: 'inlineSpan',
    group: 'block',
    content: 'inline*',
    parseHTML() {
      return [{ tag: 'span' }];
    },
    renderHTML({ HTMLAttributes }) {
      return [
        'span',
        {
          ...HTMLAttributes,
          ...(className ? { class: className } : {}),
        },
        0,
      ];
    },
  });
}

/**
 * Creates a TipTap document node that restricts content to a single block type.
 * Used for fields like "title" that should only allow one heading.
 */
function createSingleBlockDocument(config: SingleBlockConfig) {
  const content = config.tag === 'inline' ? 'inlineSpan' : config.tag;
  return TiptapNode.create({
    name: 'doc',
    topNode: true,
    content,
  });
}

// =============================================================================
// EXTENSION BUILDER
// =============================================================================

export interface BuildExtensionsOptions {
  nodeClasses?: RichTextNodeClasses | null;
  singleBlock?: SingleBlockConfig | null;
  /** Enable undo/redo. Default: false (disabled for collaborative editing). */
  undoRedo?: false | Record<string, never>;
}

/**
 * Builds TipTap extensions with node classes and prose normalization.
 *
 * Prose normalization (word-wrap, ligature control, etc.) is always applied
 * to paragraph and heading nodes. Additional node classes from schemas are
 * merged on top.
 *
 * Consumers should append Collaboration extension separately when needed,
 * keeping that dependency out of shared code.
 */
export function buildExtensions(options: BuildExtensionsOptions = {}) {
  const { nodeClasses, singleBlock, undoRedo = false } = options;

  return [
    StarterKit.configure({
      undoRedo,
      document: singleBlock ? false : undefined,
      paragraph: {
        HTMLAttributes: {
          class: clsx(proseStyles.prose, nodeClasses?.paragraph),
        },
      },
      heading: {
        HTMLAttributes: {
          class: clsx(proseStyles.prose, nodeClasses?.heading),
        },
      },
      bulletList: nodeClasses?.bulletList
        ? { HTMLAttributes: { class: nodeClasses.bulletList } }
        : {},
      orderedList: nodeClasses?.orderedList
        ? { HTMLAttributes: { class: nodeClasses.orderedList } }
        : {},
      listItem: nodeClasses?.listItem
        ? { HTMLAttributes: { class: nodeClasses.listItem } }
        : {},
      blockquote: nodeClasses?.blockquote
        ? { HTMLAttributes: { class: nodeClasses.blockquote } }
        : {},
      codeBlock: nodeClasses?.codeBlock
        ? { HTMLAttributes: { class: nodeClasses.codeBlock } }
        : {},
      hardBreak: nodeClasses?.hardBreak
        ? { HTMLAttributes: { class: nodeClasses.hardBreak } }
        : {},
      dropcursor: {
        color: false,
        class: extensionStyles.dropCursor,
      },
    }),
    ...(singleBlock ? [createSingleBlockDocument(singleBlock)] : []),
    createInlineSpanNode(
      clsx(proseStyles.prose, proseStyles.inline, nodeClasses?.inlineSpan),
    ),
    Image.configure({
      HTMLAttributes: nodeClasses?.image ? { class: nodeClasses.image } : {},
    }),
  ];
}
