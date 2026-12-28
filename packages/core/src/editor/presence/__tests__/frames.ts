import { getActiveEditorStore } from '../../editor-store-context.js'

interface Box {
  left: number
  top: number
  width: number
  height: number
}

function stubBox(element: Element, { left, top, width, height }: Box) {
  element.getBoundingClientRect = () => new DOMRect(left, top, width, height)
}

interface ShownFrame {
  /** The boxes of its nodes, in the frame's own coordinates. */
  nodes?: Record<string, Box>
  scale?: number
}

/** Shows a canvas frame of `width` by `height` content pixels whose corner is at `left` and `top` in client coordinates; pointing at a node's box finds it. */
export function showFrame(
  id: string,
  { left, top, width, height }: Box,
  { nodes = {}, scale = 1 }: ShownFrame = {},
) {
  const iframe = document.createElement('iframe')
  document.body.append(iframe)
  stubBox(iframe, { left, top, width: width * scale, height: height * scale })
  Object.defineProperty(iframe, 'clientWidth', { value: width })
  const shown = iframe.contentDocument!
  const elements = Object.entries(nodes).map(([nodeId, nodeBox]) => {
    const element = shown.createElement('div')
    element.dataset['nodeId'] = nodeId
    stubBox(element, nodeBox)
    shown.body.append(element)
    return { element, nodeBox }
  })
  shown.elementFromPoint = (x, y) =>
    elements.find(
      ({ nodeBox }) =>
        x >= nodeBox.left &&
        x < nodeBox.left + nodeBox.width &&
        y >= nodeBox.top &&
        y < nodeBox.top + nodeBox.height,
    )?.element ?? null
  getActiveEditorStore()
    .getState()
    .registerIframe({ id, iframeRef: { current: iframe } })
  return iframe
}

/** Shows the canvas's content at `box` in the page's client coordinates, scaled from `width` content pixels. */
export function showCanvasContent(box: Box, width: number) {
  const content = document.createElement('div')
  document.body.append(content)
  stubBox(content, box)
  Object.defineProperty(content, 'offsetWidth', { value: width })
  getActiveEditorStore()
    .getState()
    .setTransformedElementRef({ current: content })
}

export function clearCanvas() {
  getActiveEditorStore().getState().iframes.clear()
  getActiveEditorStore().getState().reset()
  document.body.innerHTML = ''
}
