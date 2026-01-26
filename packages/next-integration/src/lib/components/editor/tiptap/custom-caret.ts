import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import styles from './custom-caret.module.css';

/**
 * Replaces the native browser caret with a custom inline widget decoration.
 *
 * Safari's native caret occupies space in the text flow, which can cause
 * different line breaks compared to the static render. This extension hides
 * the native caret via `caret-color: transparent` and inserts a zero-width
 * widget decoration at the cursor position.
 *
 * The widget uses the same technique as y-prosemirror's collaboration cursors:
 * a `<span>` with `border-left` + `border-right` for the visual caret, offset
 * by equal negative margins so the element occupies zero net width in the text
 * flow. This avoids interfering with line-break calculations or text selection.
 */
export const CustomCaret = Extension.create({
  name: 'customCaret',

  addProseMirrorPlugins() {
    // Track pointer state so the widget is removed during drag-select.
    // Chrome's selection initiation can be blocked by the inline widget;
    // removing it on pointerdown and restoring on pointerup avoids this.
    let pointerDown = false;

    return [
      new Plugin({
        props: {
          attributes: {
            class: styles.editor,
          },
          decorations(state) {
            if (pointerDown) return DecorationSet.empty;

            const { selection } = state;
            if (!selection.empty) return DecorationSet.empty;

            const caret = document.createElement('span');
            caret.className = styles.caret;
            caret.textContent = '\u2060'; // zero-width word joiner

            return DecorationSet.create(state.doc, [
              Decoration.widget(selection.head, caret, {
                side: -1,
                key: 'custom-caret',
              }),
            ]);
          },
        },
        view(editorView) {
          const controller = new AbortController();
          const { signal } = controller;

          editorView.dom.addEventListener(
            'pointerdown',
            () => {
              pointerDown = true;
            },
            { signal },
          );

          document.addEventListener(
            'pointerup',
            () => {
              if (!pointerDown) return;
              pointerDown = false;
              editorView.dispatch(
                editorView.state.tr.setMeta('customCaretUpdate', true),
              );
            },
            { signal },
          );

          return {
            destroy() {
              controller.abort();
            },
          };
        },
      }),
    ];
  },
});
