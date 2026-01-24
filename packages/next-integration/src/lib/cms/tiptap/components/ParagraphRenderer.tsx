import type { Node } from '@tiptap/pm/model';
import { mapAttrsToHTMLAttributes } from '@tiptap/static-renderer/pm/react';
import type { ReactNode } from 'react';
import { shouldRenderTrailingBreak } from './trailing-break';

/**
 * Creates a ParagraphRenderer with an optional CSS class applied.
 */
export function createParagraphRenderer(className?: string) {
  return function ParagraphRendererWithClass({
    children,
    node,
  }: {
    children?: ReactNode;
    node: Node;
  }) {
    const { key, ...attributes } = mapAttrsToHTMLAttributes(node.attrs);
    return (
      <p key={key} {...attributes} className={className}>
        {children}
        {shouldRenderTrailingBreak(children) && (
          <br className="ProseMirror-trailingBreak" />
        )}
      </p>
    );
  };
}
