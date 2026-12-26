import {
  BufferAttribute, BufferGeometry, CustomBlending, Euler, InstancedMesh, LineBasicMaterial, LineSegments, LinearFilter, LinearMipmapLinearFilter,
  LinearSRGBColorSpace, Matrix4, Mesh, NoColorSpace, Object3D, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PlaneGeometry, Quaternion,
  Raycaster, Scene, ShaderMaterial, Texture, Vector2, Vector3, WebGLRenderer, type IUniform,
} from 'three'
import type { Composition, Version } from '../data/versions'
import { figureFragment, glassFragment, glassVertex, pieceGeometry, WIDER, worldFragment, worldVertex } from './glass'
import { shatter, type P2, type Shape } from './shatter'

export interface Pictures {
  worlds: Record<string, { small: string; large: string; ratio: number }>
  sitter: { small: string; large: string; ratio: number }
  back: { small: string; large: string; ratio: number }
}

/** How far the camera stands from him, and how far behind the glass each picture is. */
const FAR = 7
const DEEP = 3.2
const EYE = 1.02
/** The cut-out of him: how tall the file is in metres, and where its middle is. */
const FIGURE = { h: 1.545, y: 0.665 }

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

interface Live { mesh: Mesh; v: string | null; main: boolean; home: Vector3; turn: Euler; seed: number; u: Record<string, IUniform>; lift: number }

export class Mirror {
  readonly camera = new PerspectiveCamera(30, 1, 0.02, 60)
  private gl: WebGLRenderer
  private scene = new Scene()
  private group = new Object3D()
  private live: Live[] = []
  private shape!: Shape
  private tex = new Map<string, Texture>()
  private world: Mesh
  private worldU = { uTex: { value: null as Texture | null }, uPass: { value: 0 } }
  private raf = 0
  private last = 0
  private clock = 0
  private pace = 0.016
  private count = 0
  private hot: string | null = null
  private mouse = new Vector2()
  private sway = new Vector2()
  private at = 0 // 0 in the room, 1 in a version
  private goal: { v: string; from: number; to: number; t0: number; ms: number; done: () => void } | null = null
  private inside: string | null = null
  private size = { w: 1, h: 1, tan: 0.3, dx: 0, dy: 0 }
  private phone: boolean

  constructor(private canvas: HTMLCanvasElement, private versions: Version[], private pics: Pictures, opts: { phone: boolean }) {
    this.phone = opts.phone
    this.gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
    this.gl.outputColorSpace = LinearSRGBColorSpace // the shaders work in display values throughout
    this.gl.setClearColor(0, 0)
    this.gl.setPixelRatio(Math.min(devicePixelRatio, this.phone ? 1.5 : 2))
    this.world = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ vertexShader: worldVertex, fragmentShader: worldFragment, uniforms: this.worldU, depthTest: false }))
    this.world.renderOrder = 10
    this.world.visible = false
    this.scene.add(this.group, this.world)
  }

  private async load(url: string): Promise<Texture> {
    const have = this.tex.get(url)
    if (have) return have
    const img = new Image()
    img.src = url
    await img.decode()
    const t = new Texture(img)
    t.colorSpace = NoColorSpace
    t.minFilter = LinearMipmapLinearFilter
    t.magFilter = LinearFilter
    t.anisotropy = this.phone ? 1 : 4
    t.needsUpdate = true
    this.tex.set(url, t)
    this.gl.initTexture(t)
    return t
  }

  async build(kind: Composition, tall: boolean) {
    const s = shatter(kind, tall, this.versions.map(v => v.id))
    const fig = s.back ? this.pics.back : this.pics.sitter
    const [him] = await Promise.all([this.load(this.phone ? fig.small : fig.large), ...this.versions.map(v => this.load(this.pics.worlds[v.id].small))])
    this.group.traverse(o => { if (o instanceof Mesh || o instanceof LineSegments) { o.geometry.dispose(); o.material.dispose() } })
    this.group.clear()
    this.live = []
    this.shape = s
    const eye = new Vector3(0, EYE, FAR)
    const mains = new Map<string, Vector3>()
    for (const p of s.pieces) if (p.main && p.v) mains.set(p.v, new Vector3(...p.at))

    s.pieces.forEach((p, i) => {
      const v = p.v ? this.versions.find(x => x.id === p.v)! : null
      const u: Record<string, IUniform> = {
        uTex: { value: v ? this.tex.get(this.pics.worlds[v.id].small)! : null }, uHas: { value: v ? 1 : 0 }, uHot: { value: 0 }, uNear: { value: 0 }, uRich: { value: this.phone ? 0 : 1 },
        uW: { value: new Vector3() }, uR: { value: new Vector3(1, 0, 0) }, uU: { value: new Vector3(0, 1, 0) }, uSize: { value: new Vector2(1, 1) },
        uFocus: { value: new Vector2(...(v?.focus ?? [0.5, 0.5])) }, uFlat: { value: new Vector3(0, 0, 1) },
      }
      if (v) {
        const f = this.frameOf(mains.get(v.id)!, eye, v)
        u.uW.value.copy(f.at); u.uR.value.copy(f.right); u.uU.value.copy(f.up); u.uSize.value.copy(f.size)
        u.uFlat.value.set(0, 0, 1).applyEuler(new Euler(...s.pieces.find(q => q.main && q.v === v.id)!.turn))
      }
      const mesh = new Mesh(pieceGeometry(p.poly, p.main ? undefined : 0.032, p.main ? undefined : 0.008), new ShaderMaterial({ vertexShader: glassVertex, fragmentShader: glassFragment, uniforms: u }))
      mesh.position.set(...p.at)
      mesh.rotation.set(...p.turn)
      mesh.userData.v = p.v
      this.group.add(mesh)
      this.live.push({ mesh, v: p.v, main: !!p.main, home: mesh.position.clone(), turn: mesh.rotation.clone(), seed: i * 1.37, u, lift: 0 })
    })

    // Loose glass: four shapes, many times.
    const bits: P2[][] = [[[-1, -0.6], [1.2, -0.2], [-0.3, 0.9]], [[-0.5, -1.2], [0.4, -0.9], [0.3, 1.3]], [[-1, -0.5], [0.7, -0.8], [1, 0.4], [-0.4, 0.7]], [[-0.8, -0.2], [0.2, -0.9], [0.9, 0.9]]]
    bits.forEach((b, k) => {
      const mine = s.slivers.filter((x, i) => x.kind === k && (!this.phone || i % 2 === 0))
      const g = pieceGeometry(b, 0.22, 0.09)
      const m = new InstancedMesh(g, new ShaderMaterial({ vertexShader: glassVertex, fragmentShader: glassFragment, uniforms: { uTex: { value: null }, uHas: { value: 0 }, uHot: { value: 0 }, uNear: { value: 0 }, uRich: { value: 0 }, uW: { value: new Vector3() }, uR: { value: new Vector3(1, 0, 0) }, uU: { value: new Vector3(0, 1, 0) }, uSize: { value: new Vector2(1, 1) }, uFocus: { value: new Vector2(0.5, 0.5) }, uFlat: { value: new Vector3(0, 0, 1) } } }), mine.length)
      const mx = new Matrix4(), q = new Quaternion()
      mine.forEach((x, i) => m.setMatrixAt(i, mx.compose(new Vector3(...x.at), q.setFromEuler(new Euler(...x.turn)), new Vector3(x.size, x.size, x.size))))
      m.frustumCulled = false
      this.group.add(m)
    })

    if (s.wires.length) {
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(s.wires.flat(2)), 3))
      // They fade out on the way up, before they reach the words.
      const c = s.wires.flatMap(w => { const low = Math.min(w[0][1], w[1][1]); return w.flatMap(p => [0.36, 0.45, 0.42, p[1] === low ? 0.75 : 0]) })
      g.setAttribute('color', new BufferAttribute(new Float32Array(c), 4))
      this.group.add(new LineSegments(g, new LineBasicMaterial({ vertexColors: true, transparent: true })))
    }

    const fm = new Mesh(new PlaneGeometry(FIGURE.h * fig.ratio, FIGURE.h), new ShaderMaterial({
      vertexShader: worldVertex, fragmentShader: figureFragment, uniforms: { uTex: { value: him }, uFade: { value: 1 } },
      transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    }))
    fm.position.y = FIGURE.y
    fm.renderOrder = 5
    this.group.add(fm)
  }

  /** Where a version's picture stands: straight behind its piece as seen from the camera, facing it. */
  private frameOf(piece: Vector3, eye: Vector3, v: Version) {
    const dir = piece.clone().sub(eye)
    const reach = dir.length()
    dir.normalize()
    const right = new Vector3().crossVectors(dir, new Vector3(0, 1, 0)).normalize()
    const up = new Vector3().crossVectors(right, dir)
    const h = this.shape.world * ((reach + DEEP) / reach)
    return { at: piece.clone().addScaledVector(dir, DEEP), dir, right, up, size: new Vector2(h * this.pics.worlds[v.id].ratio, h), piece }
  }

  /** Fit the arrangement into `stage` (the free part of the page), while the canvas covers all of it. */
  resize(w: number, h: number, stage: { x: number; y: number; w: number; h: number }) {
    const f = this.shape.frame
    const k = Math.min(stage.w / (2 * f.w), stage.h / (2 * f.h))
    const cy = stage.y + stage.h / 2 + (f.y - EYE) * k
    this.size = { w, h, tan: h / 2 / (k * FAR), dx: stage.x + stage.w / 2 - w / 2, dy: cy - h / 2 }
    this.gl.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.fov = (Math.atan(this.size.tan) * 360) / Math.PI
    this.paint()
  }

  private place() {
    const { w, h, tan, dx, dy } = this.size
    const e = this.at
    const eye = new Vector3(this.sway.x * 0.22, EYE + this.sway.y * 0.12, FAR)
    const face = new Vector3(0, EYE, 0)
    this.camera.up.set(0, 1, 0)
    const id = this.goal?.v ?? this.inside
    if (id && e > 0) {
      const v = this.versions.find(x => x.id === id)!
      const piece = this.live.find(l => l.v === id && l.main)!
      const f = this.frameOf(piece.home, new Vector3(0, EYE, FAR), v)
      // Stop where the picture just covers the screen, the same way object-fit: cover would.
      const stop = Math.min(f.size.y / 2 / tan, f.size.x / 2 / (tan * (w / h)))
      const mid = f.at.clone().addScaledVector(f.right, (0.5 - (v.focus?.[0] ?? 0.5)) * f.size.x).addScaledVector(f.up, ((v.focus?.[1] ?? 0.5) - 0.5) * f.size.y)
      const end = mid.clone().addScaledVector(f.dir, -stop)
      // Through the middle of the piece on the way, so the edges never cut the view.
      const t = e
      const via = f.piece.clone().addScaledVector(f.dir, -0.35)
      const a = eye.clone().lerp(via, Math.min(1, t / 0.86))
      eye.copy(t < 0.86 ? a : via.clone().lerp(end, (t - 0.86) / 0.14))
      const to = eye.clone().add(f.dir)
      const from = face.clone().sub(new Vector3(0, EYE, FAR)).normalize().add(eye)
      face.copy(from.lerp(to, Math.min(1, t / 0.7)))
      const through = eye.clone().sub(f.piece).dot(f.dir) > -0.06
      this.world.visible = through
      if (through) {
        this.world.position.copy(mid)
        this.world.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(f.right, f.up, f.dir.clone().negate()))
        this.world.scale.set(f.size.x * WIDER, f.size.y * WIDER, 1)
      }
      for (const l of this.live) l.u.uNear.value = l.v === id ? Math.min(1, t * 1.3) : 0
    } else {
      this.world.visible = false
      for (const l of this.live) l.u.uNear.value = 0
    }
    const off = 1 - Math.min(1, e / 0.7)
    this.camera.setViewOffset(w, h, -dx * off, -dy * off, w, h)
    this.camera.position.copy(eye)
    this.camera.lookAt(face)
    this.camera.updateMatrixWorld()
  }

  private paint() {
    if (!this.shape) return
    this.place()
    this.gl.render(this.scene, this.camera)
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.clock += dt
    this.keepUp(dt)
    if (this.goal) {
      const g = this.goal
      const t = Math.min(1, (now - g.t0) / g.ms)
      this.at = g.from + (g.to - g.from) * ease(t)
      this.worldU.uPass.value = Math.max(0, Math.min(1, (this.at - 0.8) / 0.2))
      if (t === 1) {
        this.goal = null
        this.inside = g.to ? g.v : null
        this.paint()
        if (g.to) this.stop() // nothing moves in there: the page shows the picture itself
        g.done()
        return
      }
    }
    const k = 1 - Math.exp(-dt * 4)
    this.sway.x += (this.mouse.x - this.sway.x) * k
    this.sway.y += (this.mouse.y - this.sway.y) * k
    const T = this.clock
    for (const l of this.live) {
      const want = l.v && l.v === this.hot ? 1 : 0
      l.lift += (want - l.lift) * (1 - Math.exp(-dt * 9))
      const s = l.main ? 1 : 1.8
      l.mesh.position.set(l.home.x, l.home.y + Math.sin(T * 0.5 + l.seed) * 0.010 * s, l.home.z + l.lift * 0.22)
      l.mesh.rotation.set(l.turn.x * (1 - l.lift * 0.7) + Math.sin(T * 0.37 + l.seed) * 0.014 * s, l.turn.y * (1 - l.lift * 0.5) + Math.sin(T * 0.43 + l.seed * 2) * 0.020 * s, l.turn.z + Math.sin(T * 0.29 + l.seed * 3) * 0.006 * s)
      l.u.uHot.value = l.lift
    }
    this.paint()
  }

  /** On a slow graphics chip, draw fewer pixels until movement is smooth again. */
  private keepUp(dt: number) {
    this.pace += (dt - this.pace) * 0.06
    if (++this.count < 45 || this.pace < 0.024) return
    this.count = 0
    const now = this.gl.getPixelRatio()
    if (now > 0.8) this.gl.setPixelRatio(Math.max(0.75, now * 0.78))
  }

  start() {
    if (this.raf) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }
  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  point(x: number, y: number) { this.mouse.set((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2) }
  highlight(v: string | null) { this.hot = v }

  /** The version under a point of the page. */
  pick(x: number, y: number): string | null {
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2), this.camera)
    const hit = ray.intersectObjects(this.live.map(l => l.mesh), false)[0]
    return hit?.object.userData.v ?? null
  }

  /** Middle of a version's piece on the page, in pixels. */
  spot(v: string): { x: number; y: number } {
    const l = this.live.find(q => q.v === v && q.main)!
    const p = l.mesh.position.clone().project(this.camera)
    return { x: ((p.x + 1) / 2) * this.size.w, y: ((1 - p.y) / 2) * this.size.h }
  }

  async enter(v: string, ms = 1500): Promise<void> {
    const pic = this.pics.worlds[v]
    this.worldU.uTex.value = this.tex.get(pic.small)!
    void this.load(pic.large).then(t => { if (this.goal?.v === v || this.inside === v) { this.worldU.uTex.value = t; for (const l of this.live) if (l.v === v && l.main) l.u.uTex.value = t } })
    this.hot = null
    const from = this.goal?.v === v ? this.at : 0
    return new Promise(done => { this.goal = { v, from, to: 1, t0: performance.now(), ms: ms * (1 - from) + 1, done }; this.start() })
  }
  async leave(ms = 1200): Promise<void> {
    const v = this.goal?.v ?? this.inside
    if (!v) return
    return new Promise(done => { this.goal = { v, from: this.at, to: 0, t0: performance.now(), ms: ms * this.at + 1, done }; this.start() })
  }

  /** For tools/stills.mjs: the outlines of the pieces, on screen. */
  outlines() {
    this.rest()
    return this.live.filter(l => l.main && l.v).map((l, i) => {
      const poly = this.shape.pieces.filter(p => p.main && p.v)[i].poly
      return { v: l.v, points: poly.map(([x, y]) => { const p = new Vector3(x, y, 0).applyMatrix4(l.mesh.matrixWorld).project(this.camera); return [Math.round(((p.x + 1) / 2) * 1000 * (this.size.w / this.size.h)) , Math.round(((1 - p.y) / 2) * 1000)] }) }
    })
  }
  still() { this.rest(); return this.canvas.toDataURL('image/png') }
  /** Everything at its starting place, as in the stills. */
  private rest() {
    this.stop()
    this.sway.set(0, 0)
    for (const l of this.live) { l.mesh.position.copy(l.home); l.mesh.rotation.copy(l.turn); l.u.uHot.value = l.lift = 0 }
    this.paint()
  }
  get frameShape() { return this.shape.frame }
  dispose() { this.stop(); this.gl.dispose() }
}
