import type { ReactNode } from 'react';

/**
 * Checks if a trailing break should be rendered for TipTap content.
 *
 * TipTap includes <br> tags in the editor for visual height in empty blocks
 * or after hard breaks, but getHTML() doesn't include them. This causes
 * visual discrepancies between the editor and rendered output.
 *
 * @see https://github.com/ueberdosis/tiptap/issues/412
 */
export function shouldRenderTrailingBreak(children: ReactNode): boolean {
  const childArray = Array.isArray(children)
    ? children
    : children
      ? [children]
      : [];

  if (childArray.length === 0) {
    return true;
  }

  const lastChild = childArray[childArray.length - 1];
  const lastChildIsHardBreak =
    lastChild &&
    typeof lastChild === 'object' &&
    'props' in lastChild &&
    lastChild.props?.node?.type?.name === 'hardBreak';

  return lastChildIsHardBreak;
}
