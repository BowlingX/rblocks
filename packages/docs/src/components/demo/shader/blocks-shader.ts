const VERTEX_SRC = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`

const FRAGMENT_SRC = `
precision highp float;

uniform vec2  u_resolution;
uniform float u_time;
uniform vec3  u_accent;
uniform float u_dark;
uniform float u_density;
uniform float u_intensity;

float hash11(float n) { return fract(sin(n * 78.233) * 43758.5453123); }
float hash21(vec2 p)  { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

void main() {
  vec2  frag = gl_FragCoord.xy;
  vec2  res  = u_resolution;
  vec2  uv   = frag / res;

  float cell = res.x / max(u_density, 6.0);
  vec2  g    = frag / cell;
  float rows = res.y / cell;
  float col  = floor(g.x);
  float row  = floor(g.y);
  vec2  ic   = fract(g);
  float r    = hash11(col + 1.0);

  float cycle  = 14.0 + r * 10.0;
  float phase  = fract((u_time + r * cycle) / cycle);
  float target = 1.0 + floor(r * 3.0);
  float stackH = target * smoothstep(0.0, 0.75, phase) * (1.0 - smoothstep(0.88, 1.0, phase));
  float inStack = step(row + 1.0, stackH + 0.001);

  float speed  = 1.6 + r * 1.6;
  float drop   = mod(u_time * speed + r * 37.0, rows + 3.0);
  float landed = max(rows - drop, stackH);
  float inPiece = step(row, landed) * step(landed, row + 1.0);

  float filled = clamp(inStack + inPiece, 0.0, 1.0);

  vec2  d      = abs(ic - 0.5);
  float inset  = 1.0 - smoothstep(0.34, 0.46, max(d.x, d.y));
  float topLit = smoothstep(0.62, 0.98, ic.y) * 0.5;
  float block  = filled * inset;

  block *= 1.0 - 0.75 * smoothstep(0.75, 0.0,
             length((uv - vec2(0.34, 0.55)) * vec2(1.4, 2.2)));

  vec3 bgTop    = mix(vec3(0.976, 0.976, 0.984), vec3(0.043, 0.047, 0.063), u_dark);
  vec3 bgBottom = mix(vec3(0.921, 0.929, 0.949), vec3(0.075, 0.082, 0.110), u_dark);
  vec3 bg       = mix(bgBottom, bgTop, uv.y);
  vec3 blockCol = mix(u_accent * 0.85 + 0.10, u_accent, u_dark);
  float blockA  = mix(0.14, 0.26, u_dark) * u_intensity;

  vec3 color = mix(bg, blockCol, block * (blockA + topLit * blockA));

  float line = 1.0 - smoothstep(0.0, 0.035, min(ic.x, ic.y));
  color = mix(color, mix(color, blockCol, 0.5), line * 0.05 * u_intensity);

  color = mix(color, u_accent,
              smoothstep(0.55, 0.0, uv.y) * mix(0.05, 0.10, u_dark) * u_intensity);

  float n = hash21(mod(frag, 512.0) + floor(u_time * 24.0) * 7.0);
  color += (n - 0.5) * mix(0.035, 0.055, u_dark);

  color *= mix(0.96, 1.0, smoothstep(1.1, 0.35, distance(uv, vec2(0.5))));

  gl_FragColor = vec4(color, 1.0);
}
`

export interface ShaderProgram {
  program: WebGLProgram
  dispose: () => void
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function linkProgram(
  gl: WebGLRenderingContext,
  vertex: WebGLShader,
  fragment: WebGLShader,
): WebGLProgram | null {
  const program = gl.createProgram()
  if (!program) return null
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program
  gl.deleteProgram(program)
  return null
}

function deleteShaders(
  gl: WebGLRenderingContext,
  ...shaders: (WebGLShader | null)[]
) {
  for (const shader of shaders) {
    if (shader) gl.deleteShader(shader)
  }
}

export function createProgram(gl: WebGLRenderingContext): ShaderProgram | null {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SRC)
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SRC)
  const program = vertex && fragment ? linkProgram(gl, vertex, fragment) : null
  if (!program) {
    deleteShaders(gl, vertex, fragment)
    return null
  }
  return {
    program,
    dispose: () => {
      gl.deleteProgram(program)
      deleteShaders(gl, vertex, fragment)
    },
  }
}

export type Rgb = [number, number, number]

export function parseHexColor(value: string | undefined, fallback: Rgb): Rgb {
  if (!value) return fallback
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/iu.exec(value.trim())
  if (!match) return fallback
  let hex = match[1]!
  if (hex.length === 3) {
    hex = [...hex].map((char) => char + char).join('')
  }
  return [
    Number.parseInt(hex.slice(0, 2), 16) / 255,
    Number.parseInt(hex.slice(2, 4), 16) / 255,
    Number.parseInt(hex.slice(4, 6), 16) / 255,
  ]
}
