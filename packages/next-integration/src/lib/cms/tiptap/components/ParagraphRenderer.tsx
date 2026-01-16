import type { Node } from '@tiptap/pm/model';
import { mapAttrsToHTMLAttributes } from '@tiptap/static-renderer/pm/react';
import type { ReactNode } from 'react';

/**
 * Custom paragraph renderer that handles empty paragraphs and trailing line breaks.
 *
 * This addresses the TipTap issue where empty paragraphs in the editor contain <br> tags
 * for visual height, but getHTML() doesn't include them, causing visual discrepancies.
 *
 * @see https://github.com/ueberdosis/tiptap/issues/412
 */
export const ParagraphRenderer = ({
  children,
  node,
}: {
  children?: ReactNode;
  node: Node;
}) => {
  const childArray = Array.isArray(children)
    ? children
    : children
      ? [children]
      : [];

  const isEmpty = childArray.length === 0;

  const lastChild = childArray[childArray.length - 1];
  const lastChildIsBr =
    lastChild &&
    typeof lastChild === 'object' &&
    'props' in lastChild &&
    lastChild.props?.node?.type?.name === 'hardBreak';

  const { key, ...attributes } = mapAttrsToHTMLAttributes(node.attrs);
  return (
    <p key={key} {...attributes}>
      {children}
      {(lastChildIsBr || isEmpty) && (
        <br className="ProseMirror-trailingBreak" />
      )}
    </p>
  );
};
