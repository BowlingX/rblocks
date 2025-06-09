type WebkitGestureEventInit = {
  scale: number
  rotation: number
  pageX: number
  pageY: number
} & PointerEventInit

export class ProxiedWebkitGestureEvent extends Event {
  readonly scale: number
  readonly rotation: number
  readonly pageX: number
  readonly pageY: number
  readonly clientX?: number
  readonly clientY?: number
  readonly screenX?: number
  readonly screenY?: number
  readonly view?: Window | null

  readonly shiftKey?: boolean
  readonly altKey?: boolean
  readonly metaKey?: boolean
  readonly ctrlKey?: boolean

  constructor(
    type: string,
    eventInitDict: CustomEventInit & WebkitGestureEventInit,
  ) {
    super(type, eventInitDict)

    this.scale = eventInitDict.scale
    this.rotation = eventInitDict.rotation
    this.pageX = eventInitDict.pageX
    this.pageY = eventInitDict.pageY

    this.shiftKey = eventInitDict.shiftKey
    this.altKey = eventInitDict.altKey
    this.metaKey = eventInitDict.metaKey
    this.ctrlKey = eventInitDict.ctrlKey
    this.clientX = eventInitDict.clientX
    this.clientY = eventInitDict.clientY

    this.screenX = eventInitDict.screenX
    this.screenY = eventInitDict.screenY
    this.view = eventInitDict.view
  }
}
