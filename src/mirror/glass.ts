/** Broken mirror glass: the shape of a piece and how light behaves on it. */
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three'
import type { P2 } from './shatter'

/** How much wider than the picture its plane is. */
export const WIDER = 3
const THICK = 0.058
const BEVEL = 0.014

/** Face, bevelled rim, green side and dull back, each flat-shaded. aKind: 0 face, 1 rim, 2 side, 3 back. */
export function pieceGeometry(poly: P2[], thick = THICK, bevel = BEVEL): BufferGeometry {
  const n = poly.length
  const inset = poly.map((p, i) => {
    const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n]
    const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]]
    const lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1
    const m = [-(u[1] / lu + v[1] / lv), u[0] / lu + v[0] / lv]
    const lm = Math.hypot(m[0], m[1]) || 1
    const k = Math.min(bevel / Math.max(0.35, lm / 2), Math.min(lu, lv) * 0.4)
    return [p[0] + (m[0] / lm) * k, p[1] + (m[1] / lm) * k] as P2
  })
  const pos: number[] = [], nor: number[] = [], kind: number[] = []
  const tri = (a: number[], b: number[], c: number[], k: number) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(q[0], q[1], q[2]) || 1
    for (const p of [a, b, c]) { pos.push(...p); nor.push(q[0] / l, q[1] / l, q[2] / l); kind.push(k) }
  }
  const quad = (a: number[], b: number[], c: number[], d: number[], k: number) => { tri(a, b, c, k); tri(a, c, d, k) }
  for (const [a, b, c] of ShapeUtils.triangulateShape(inset.map(p => new Vector2(p[0], p[1])), [])) {
    tri([...inset[a], 0], [...inset[b], 0], [...inset[c], 0], 0)
    tri([...inset[c], -thick], [...inset[b], -thick], [...inset[a], -thick], 3)
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    quad([...inset[i], 0], [...poly[i], -bevel * 0.7], [...poly[j], -bevel * 0.7], [...inset[j], 0], 1)
    quad([...poly[i], -bevel * 0.7], [...inset[i], -thick], [...inset[j], -thick], [...poly[j], -bevel * 0.7], 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  g.setAttribute('aKind', new BufferAttribute(new Float32Array(kind), 1))
  return g
}

/** A picture has no edge: past it, its last colours carry on, softer and softer. */
const PICTURE = /* glsl */ `
vec3 pic(vec2 uv) {
  vec2 q = clamp(uv, .01, .99);
  float out1 = length(uv - q);
  return texture2D(uTex, mix(q, vec2(.5), min(.12, out1 * .2)), min(7., out1 * 60.)).rgb;
}`

/** The room the glass reflects: pale daylight, two windows, and some dark, without which nothing looks like a mirror. */
const ROOM = /* glsl */ `
vec3 room(vec3 d) {
  float a = atan(d.x, d.z);
  vec3 c = mix(vec3(.24, .35, .31), vec3(.70, .80, .76), smoothstep(-.55, .12, d.y));
  c = mix(c, vec3(.95, .985, .97), smoothstep(.1, .85, d.y));
  c *= 1. - .50 * smoothstep(.25, 0., abs(abs(a) - 1.75)) * smoothstep(.75, .1, abs(d.y));
  c *= 1. - .45 * smoothstep(.12, 0., abs(a + .62)) ;
  float s = a + d.y * .55; // the light falls at a slant
  float w1 = smoothstep(.07, 0., abs(s - .44) - .13) * smoothstep(.12, 0., abs(d.y - .20) - .20);
  float w2 = smoothstep(.07, 0., abs(s + 1.15) - .20) * smoothstep(.12, 0., abs(d.y - .24) - .34);
  float w3 = smoothstep(.035, 0., abs(s + .20) - .028) + .6 * smoothstep(.02, 0., abs(s + .10) - .010);
  return c + vec3(.95, 1., .97) * (w1 * 1.1 + w2 * 1.2 + w3 * .55);
}`

export const glassVertex = /* glsl */ `
attribute float aKind;
varying vec3 vP; varying vec3 vN; varying float vKind;
void main() {
  #ifdef USE_INSTANCING
    mat4 m = modelMatrix * instanceMatrix;
  #else
    mat4 m = modelMatrix;
  #endif
  vec4 w = m * vec4(position, 1.);
  vP = w.xyz; vN = normalize(mat3(m) * normal); vKind = aKind;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

/**
 * The picture isn't painted on the glass: it stands some way behind it
 * (uW: centre, right, up), and each pixel looks through at it. That is what
 * makes it move like a reflection, and what lets the camera fly in.
 */
export const glassFragment = /* glsl */ `
precision highp float;
varying vec3 vP; varying vec3 vN; varying float vKind;
uniform sampler2D uTex;
uniform float uHas; uniform float uHot; uniform float uNear; uniform float uRich;
uniform vec3 uW; uniform vec3 uR; uniform vec3 uU; uniform vec2 uSize; uniform vec2 uFocus; uniform vec3 uFlat;
${ROOM}
vec2 look(vec3 d) {
  vec3 n = cross(uR, uU);
  float t = dot(uW - cameraPosition, n) / dot(d, n);
  vec3 h = cameraPosition + d * t - uW;
  return vec2(dot(h, uR), dot(h, uU)) / uSize + vec2(uFocus.x, 1. - uFocus.y);
}
${PICTURE}
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vP);
  float nv = max(dot(N, V), 0.);
  float F = .05 + .95 * pow(1. - nv, 5.);
  vec3 R = reflect(-V, N);
  vec3 env = room(R);
  vec3 c;
  if (vKind < .5) {
    // Silver: the picture, bent a little by the tilt of this piece, with the room over it.
    vec3 seen = uHas > .5 ? pic(look(normalize(-V + (N - uFlat) * .10 * (1. - uNear)))) * mix(vec3(.965, 1., .985), vec3(1.), uNear) : env * vec3(.93, .985, .96);
    if (uHas > .5) seen = mix(seen, seen * seen * (3. - 2. * seen), .55 * (1. - uNear));
    float over = min(.42, F * .8 + .015 + .20 * smoothstep(1., 1.9, env.g)) * (1. - uNear);
    c = uHas > .5 ? seen * (1. - over * .5) + min(env, 1.6) * over * .62 : seen * (1. - .15 * F);
    c += uHot * vec3(.05, .07, .06);
  } else if (vKind < 1.5) {
    // The rim: ground glass that bends the picture hard and catches the windows.
    vec3 seen = env;
    if (uHas > .5) {
      vec2 uv = look(normalize(-V + N * .55));
      seen = uRich > .5 ? vec3(pic(uv + .012).r, pic(uv).g, pic(uv - .012).b) : pic(uv);
    }
    c = mix(seen * vec3(.80, 1.02, .93), env, .42) * 1.12 + pow(max(dot(N, normalize(vec3(-.45, .75, .5))), 0.), 6.) * .55;
    c = mix(c, vec3(1.), uHot * .35);
  } else if (vKind < 2.5) {
    // The broken side: deep bottle green with light travelling in it.
    float g = pow(1. - nv, 2.);
    c = mix(vec3(.015, .17, .135), vec3(.36, .78, .64), g * .55 + .55 * smoothstep(-.1, .95, N.y)) + env * F * .8;
    c = mix(c, vec3(.75, 1., .9), uHot * .3);
  } else {
    c = mix(vec3(.17, .22, .205), vec3(.40, .47, .44), N.y * .5 + .5) * (.7 + .3 * nv);
  }
  gl_FragColor = vec4(c, 1.);
}`

/** The picture itself, once the camera is through the glass. */
export const worldFragment = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex; uniform float uPass;
${PICTURE}
void main() {
  vec2 at = (vUv - .5) * ${WIDER}.; // the plane is wider than the picture
  float l = length(at);
  vec2 uv = at + .5 + (l > 0. ? at / l : at) * sin(l * 22. - uPass * 9.) * .006 * uPass * (1. - uPass) * 4.;
  gl_FragColor = vec4(pic(uv), 1.);
}`
export const worldVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`

export const figureFragment = /* glsl */ `
precision highp float;
varying vec2 vUv; uniform sampler2D uTex; uniform float uFade;
void main() { vec4 t = texture2D(uTex, vUv); gl_FragColor = vec4(t.rgb * t.a, t.a) * uFade; }`
