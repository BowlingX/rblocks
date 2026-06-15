import * as Y from 'yjs'

export type DisposableYDoc = Y.Doc & Disposable

export function makeYDoc(
  opts?: ConstructorParameters<typeof Y.Doc>[0],
): DisposableYDoc {
  const doc = new Y.Doc(opts) as DisposableYDoc
  doc[Symbol.dispose] = () => {
    doc.destroy()
  }
  return doc
}
