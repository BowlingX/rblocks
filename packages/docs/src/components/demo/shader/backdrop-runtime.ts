import type { Rgb, ShaderProgram } from './blocks-shader'

import { createProgram } from './blocks-shader'

export interface BackdropFrame {
  accent: Rgb
  density: number
  intensity: number
  dark: boolean
}

export interface BackdropRuntime {
  redraw: () => void
  dispose: () => void
}

const FRAME_MS = 25
const STATIC_TIME_S = 8
const MAX_AREA_PX = 2_200_000
const STATIC_MAX_WIDTH_PX = 600

const pendingLose = new WeakMap<
  HTMLCanvasElement,
  ReturnType<typeof setTimeout>
>()

function cancelPendingLose(canvas: HTMLCanvasElement) {
  const pending = pendingLose.get(canvas)
  if (!pending) return
  clearTimeout(pending)
  pendingLose.delete(canvas)
}

function scheduleLoseContext(
  canvas: HTMLCanvasElement,
  gl: WebGLRenderingContext,
) {
  const timer = setTimeout(() => {
    pendingLose.delete(canvas)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }, 0)
  pendingLose.set(canvas, timer)
}

function getContext(canvas: HTMLCanvasElement) {
  return (canvas.getContext('webgl2') ??
    canvas.getContext('webgl')) as WebGLRenderingContext | null
}

interface GlLocations {
  resolution: WebGLUniformLocation | null
  time: WebGLUniformLocation | null
  accent: WebGLUniformLocation | null
  dark: WebGLUniformLocation | null
  density: WebGLUniformLocation | null
  intensity: WebGLUniformLocation | null
}

interface GlState {
  program: ShaderProgram
  buffer: WebGLBuffer
  locations: GlLocations
}

function lookupLocations(
  gl: WebGLRenderingContext,
  program: WebGLProgram,
): GlLocations {
  return {
    resolution: gl.getUniformLocation(program, 'u_resolution'),
    time: gl.getUniformLocation(program, 'u_time'),
    accent: gl.getUniformLocation(program, 'u_accent'),
    dark: gl.getUniformLocation(program, 'u_dark'),
    density: gl.getUniformLocation(program, 'u_density'),
    intensity: gl.getUniformLocation(program, 'u_intensity'),
  }
}

function buildGlState(gl: WebGLRenderingContext): GlState | null {
  const program = createProgram(gl)
  if (!program) return null
  const buffer = gl.createBuffer()
  if (!buffer) {
    program.dispose()
    return null
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  )
  gl.useProgram(program.program)
  const position = gl.getAttribLocation(program.program, 'a_position')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  return { program, buffer, locations: lookupLocations(gl, program.program) }
}

function canvasPixelSize(rect: DOMRect, devicePixelRatio: number) {
  let dpr = Math.min(devicePixelRatio || 1, 2)
  if (rect.width * rect.height * dpr * dpr > MAX_AREA_PX) {
    dpr = Math.max(1, Math.sqrt(MAX_AREA_PX / (rect.width * rect.height)))
  }
  return {
    width: Math.max(1, Math.round(rect.width * dpr)),
    height: Math.max(1, Math.round(rect.height * dpr)),
  }
}

function setUniforms(
  gl: WebGLRenderingContext,
  locations: GlLocations,
  canvas: HTMLCanvasElement,
  frame: BackdropFrame,
  timeS: number,
) {
  gl.uniform2f(locations.resolution, canvas.width, canvas.height)
  gl.uniform1f(locations.time, timeS)
  gl.uniform3f(locations.accent, ...frame.accent)
  gl.uniform1f(locations.dark, frame.dark ? 1 : 0)
  gl.uniform1f(locations.density, frame.density)
  gl.uniform1f(locations.intensity, frame.intensity)
}

function createPainter(
  gl: WebGLRenderingContext,
  canvas: HTMLCanvasElement,
  win: Window,
  getFrame: () => BackdropFrame,
) {
  let state = buildGlState(gl)
  if (!state) return null

  const applySize = (size: { width: number; height: number }) => {
    if (canvas.width !== size.width) canvas.width = size.width
    if (canvas.height !== size.height) canvas.height = size.height
    gl.viewport(0, 0, size.width, size.height)
  }

  const resize = () => {
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    applySize(canvasPixelSize(rect, win.devicePixelRatio))
  }

  const draw = (timeS: number) => {
    if (!state) return
    setUniforms(gl, state.locations, canvas, getFrame(), timeS)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  return {
    ready: () => state !== null,
    rebuild: () => {
      state = buildGlState(gl)
      return state !== null
    },
    invalidate: () => {
      state = null
    },
    resize,
    draw,
    drawStatic: () => {
      resize()
      draw(STATIC_TIME_S)
    },
    dispose: () => {
      if (!state) return
      gl.deleteBuffer(state.buffer)
      state.program.dispose()
      state = null
    },
  }
}

type Painter = NonNullable<ReturnType<typeof createPainter>>

function sameOriginFrameElement(win: Window): Element | null {
  try {
    return win.frameElement
  } catch {
    return null
  }
}

function observeIntersection(
  win: Window,
  signal: AbortSignal,
  setIntersecting: (value: boolean) => void,
) {
  const frameElement = sameOriginFrameElement(win)
  if (!frameElement) return
  const parent = win.parent as Window & typeof globalThis
  const observer = new parent.IntersectionObserver((entries) => {
    setIntersecting(entries.at(-1)!.isIntersecting)
  })
  observer.observe(frameElement)
  signal.addEventListener('abort', () => observer.disconnect(), { once: true })
}

function listen(
  signal: AbortSignal,
  target: EventTarget,
  type: string,
  listener: (event: Event) => void,
) {
  target.addEventListener(type, listener, { signal })
}

function watchAnimationGate(
  win: Window & typeof globalThis,
  signal: AbortSignal,
  onChange: () => void,
) {
  const ownerDocument = win.document
  const reducedMotion = win.matchMedia('(prefers-reduced-motion: reduce)')
  let intersecting = true
  let documentVisible = !ownerDocument.hidden

  listen(signal, ownerDocument, 'visibilitychange', () => {
    documentVisible = !ownerDocument.hidden
    onChange()
  })
  listen(signal, reducedMotion, 'change', onChange)
  observeIntersection(win, signal, (value) => {
    intersecting = value
    onChange()
  })

  return () =>
    intersecting &&
    documentVisible &&
    !reducedMotion.matches &&
    win.innerWidth >= STATIC_MAX_WIDTH_PX
}

function createFrameLoop(win: Window, draw: (timeS: number) => void) {
  let running = false
  let frame = 0
  let lastDraw = 0

  const loop = (timestamp: number) => {
    frame = win.requestAnimationFrame(loop)
    if (timestamp - lastDraw < FRAME_MS) return
    lastDraw = timestamp
    draw(timestamp / 1000)
  }

  return {
    running: () => running,
    start: () => {
      if (running) return
      running = true
      lastDraw = 0
      frame = win.requestAnimationFrame(loop)
    },
    stop: () => {
      if (!running) return
      running = false
      win.cancelAnimationFrame(frame)
    },
  }
}

function createPlayer(
  win: Window & typeof globalThis,
  canvas: HTMLCanvasElement,
  painter: Painter,
): BackdropRuntime {
  const controller = new AbortController()
  const { signal } = controller
  const frames = createFrameLoop(win, painter.draw)

  const update = () => {
    if (signal.aborted || !painter.ready()) return
    if (shouldAnimate()) {
      frames.start()
      return
    }
    frames.stop()
    painter.drawStatic()
  }

  const resizeObserver = new win.ResizeObserver(() => {
    painter.resize()
    if (!frames.running()) painter.drawStatic()
  })
  resizeObserver.observe(canvas)
  signal.addEventListener('abort', () => resizeObserver.disconnect(), {
    once: true,
  })

  const shouldAnimate = watchAnimationGate(win, signal, update)

  listen(signal, canvas, 'webglcontextlost', (event) => {
    event.preventDefault()
    frames.stop()
    painter.invalidate()
  })
  listen(signal, canvas, 'webglcontextrestored', () => {
    if (!painter.rebuild()) return
    painter.resize()
    update()
  })

  painter.resize()
  update()

  return {
    redraw: () => {
      if (!frames.running() && !signal.aborted) painter.drawStatic()
    },
    dispose: () => {
      controller.abort()
      frames.stop()
      painter.dispose()
    },
  }
}

export function createBackdropRuntime(
  canvas: HTMLCanvasElement,
  getFrame: () => BackdropFrame,
): BackdropRuntime | null {
  const win = canvas.ownerDocument.defaultView
  if (!win) return null
  cancelPendingLose(canvas)
  const gl = getContext(canvas)
  if (!gl) return null
  const painter = createPainter(gl, canvas, win, getFrame)
  if (!painter) return null
  const player = createPlayer(win, canvas, painter)
  return {
    redraw: player.redraw,
    dispose: () => {
      player.dispose()
      scheduleLoseContext(canvas, gl)
    },
  }
}
