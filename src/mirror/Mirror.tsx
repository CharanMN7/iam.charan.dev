import { useCallback, useEffect, useRef, useState } from 'react'
import { choosing, composition, compositions, versions, type Composition } from '../data/versions'
import type { Mirror as Live, Pictures } from './scene'

const isView = (x: string | null): x is Composition => compositions.some(c => c.id === x)
const versionInUrl = () => versions.find(v => v.id === decodeURIComponent(location.hash.slice(1)))?.id ?? null
const root = () => document.documentElement
const section = (id: string) => document.getElementById(id)!
const tall = () => innerWidth <= innerHeight

/**
 * Brings the mirror to life over the still page. The links, texts and stills
 * are plain HTML and work without this; with reduced motion, or without
 * WebGL, they stay as they are and only focus is looked after.
 */
export default function Mirror({ pictures }: { pictures: Pictures }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const tag = useRef<HTMLDivElement>(null)
  const live = useRef<Live | null>(null)
  const [view, setView] = useState<Composition>(composition)
  const viewNow = useRef(view)
  const hot = useRef<string | null>(null)

  const light = useCallback((id: string | null) => {
    if (hot.current === id) return
    hot.current = id
    live.current?.highlight(id)
    for (const a of document.querySelectorAll<HTMLAnchorElement>('.versions a')) a.toggleAttribute('data-hot', a.hash === `#${id}`)
    const t = tag.current!
    t.toggleAttribute('data-on', !!id)
    if (id) t.textContent = versions.find(v => v.id === id)!.name
  }, [])

  useEffect(() => {
    const v = new URLSearchParams(location.search).get('view')
    if (isView(v)) {
      viewNow.current = v
      setView(v)
    }
    let gone = false
    let busy = Promise.resolve()
    let here: string | null = null
    let came: string | null = null
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')

    const fit = () => {
      const m = live.current
      if (!m) return
      const s = document.querySelector('.stage')!.getBoundingClientRect()
      m.resize(innerWidth, innerHeight, { x: s.x, y: s.y, w: s.width, h: s.height })
    }

    const open = (id: string, on: boolean) => section(id).toggleAttribute('data-open', on)
    /** Follow the address: into a version, or back out. */
    const go = (first = false) => {
      busy = busy.then(async () => {
        const to = versionInUrl()
        if (to === here || gone) return
        const m = live.current
        light(null)
        if (here) {
          const was = here
          open(was, false)
          if (m) await m.leave(to ? 500 : 1200)
          here = null
          root().removeAttribute('data-in')
          if (!to) document.querySelector<HTMLElement>(`.versions a[href="#${was}"]`)?.focus({ preventScroll: true })
        }
        if (to) {
          here = to
          root().setAttribute('data-in', to)
          if (m) await m.enter(to, first ? 1 : 1500)
          open(to, true)
          section(to).querySelector<HTMLElement>('h2')!.focus({ preventScroll: true })
        }
      })
    }

    const wake = async () => {
      const { Mirror: Scene } = await import('./scene')
      if (gone) return
      const m = new Scene(canvas.current!, versions, pictures, { phone: matchMedia('(pointer: coarse)').matches || innerWidth < 700 })
      let t = tall()
      await m.build(viewNow.current, t)
      if (gone) return m.dispose()
      live.current = m
      fit()
      const resized = async () => {
        if (tall() !== t) {
          t = tall()
          await m.build(viewNow.current, t)
        }
        fit()
      }
      addEventListener('resize', resized, { signal: off.signal })
      if (here) await m.enter(here, 1)
      else m.start()
      requestAnimationFrame(() => root().classList.add('live'))
      if (import.meta.env.DEV) Object.assign(window, { __mirror: m })
    }

    const off = new AbortController()
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void) => addEventListener(k, f, { signal: off.signal })
    on('hashchange', () => go())
    on('keydown', e => {
      if (e.key === 'Escape' && here) {
        if (came) history.back()
        else location.hash = ''
      }
    })
    document.addEventListener('visibilitychange', () => {
      const m = live.current
      if (document.hidden) m?.stop()
      else if (!root().hasAttribute('data-in')) m?.start()
    }, { signal: off.signal })

    // The same light from the glass, the list and the keyboard.
    const list = document.querySelector('.versions')!
    const over = (e: Event) => light((e.target as HTMLElement).closest('a')?.hash.slice(1) ?? null)
    for (const k of ['pointerover', 'focusin']) list.addEventListener(k, over, { signal: off.signal })
    for (const k of ['pointerleave', 'focusout']) list.addEventListener(k, () => light(null), { signal: off.signal })
    document.addEventListener('click', e => {
      const a = (e.target as HTMLElement).closest?.('a')
      if (a?.hash && a.origin === location.origin) came = a.hash
    }, { signal: off.signal })

    const c = canvas.current!
    c.addEventListener('pointermove', e => {
      const m = live.current
      if (!m) return
      if (e.pointerType === 'mouse') {
        m.point(e.clientX, e.clientY)
        const id = m.pick(e.clientX, e.clientY)
        c.style.cursor = id ? 'pointer' : ''
        light(id)
      }
    }, { signal: off.signal })
    c.addEventListener('pointerleave', () => light(null), { signal: off.signal })
    c.addEventListener('click', e => {
      const id = live.current?.pick(e.clientX, e.clientY)
      if (id) {
        came = id
        location.hash = id
      }
    }, { signal: off.signal })

    // The name beside the lit piece.
    let raf = 0
    const follow = () => {
      raf = requestAnimationFrame(follow)
      if (!hot.current || !live.current) return
      const p = live.current.spot(hot.current)
      tag.current!.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%)`
    }

    here = null
    go(true)
    const canDraw = (() => { try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false } })()
    if (!reduce.matches && canDraw) {
      follow()
      void wake().catch(() => { live.current = null }) // the still page is already there
    }
    return () => {
      gone = true
      off.abort()
      cancelAnimationFrame(raf)
      live.current?.dispose()
      live.current = null
    }
  }, [light, pictures])

  const choose = async (v: Composition) => {
    setView(v)
    viewNow.current = v
    root().dataset.view = v
    const u = new URL(location.href)
    u.searchParams.set('view', v)
    try { history.replaceState(null, '', u) } catch { /* inside a preview frame the address may be off limits */ }
    const m = live.current
    if (!m) return
    const c = canvas.current!
    await c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished
    await m.build(v, tall())
    const s = document.querySelector('.stage')!.getBoundingClientRect()
    m.resize(innerWidth, innerHeight, { x: s.x, y: s.y, w: s.width, h: s.height })
    c.getAnimations().forEach(a => a.cancel())
    c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 })
  }

  return (
    <>
      <canvas ref={canvas} className="glass" aria-hidden="true" />
      <div ref={tag} className="tag" aria-hidden="true" />
      {choosing && (
        <fieldset className="views">
          <legend>Arrangement</legend>
          {compositions.map(c => (
            <label key={c.id}>
              <input type="radio" name="view" checked={view === c.id} onChange={() => void choose(c.id)} />
              <span>{c.name}</span>
            </label>
          ))}
        </fieldset>
      )}
    </>
  )
}
