import { within } from 'storybook/test'

export function getCanvasParts(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  return {
    root: canvas.getByTestId<HTMLDivElement>('infinite-canvas-root'),
    camera: canvas.getByTestId<HTMLDivElement>('infinite-canvas-camera'),
    content: canvas.getByTestId<HTMLDivElement>('infinite-canvas-content'),
  }
}

export function parseScale(transform: string) {
  return Number(/scale\(([^)]+)\)/u.exec(transform)?.[1])
}
