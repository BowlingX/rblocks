import { Editor } from '@tiptap/core'

export class DisposableEditor extends Editor {
  [Symbol.dispose]() {
    this.destroy()
  }
}
