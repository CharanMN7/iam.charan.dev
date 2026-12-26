// Takes the still fallbacks from the live scene: `npm run dev` in one terminal, `npm run stills` in another.
// Needs Chrome; set CHROME to its path if it isn't /usr/bin/google-chrome.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const out = new URL('../src/stills/', import.meta.url).pathname
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', ...(process.env.CI ? ['--no-sandbox'] : [])] })
const files = await Promise.all(['burst', 'circle', 'pane'].flatMap(view => ['wide', 'tall'].map(async shape => {
  const p = await b.newPage({ viewport: shape === 'wide' ? { width: 1400, height: 800 } : { width: 720, height: 1300 } })
  await p.goto(`http://localhost:5210/?view=${view}`)
  await p.waitForFunction(() => window.__mirror && document.documentElement.classList.contains('live'), null, { timeout: 60000 })
  const { url, outline } = await p.evaluate(tall => {
    const m = window.__mirror, f = m.frameShape
    const h = tall ? 1100 : 1080, w = Math.round((h * f.w) / f.h)
    m.stop()
    m.gl.setPixelRatio(1)
    m.resize(w, h, { x: w * 0.069, y: h * 0.069, w: w / 1.16, h: h / 1.16 }) // site.css puts the 8% back
    const pieces = m.outlines()
    return { url: m.still(), outline: { w: Math.round((1000 * w) / h), pieces } }
  }, shape === 'tall')
  const name = `${view}-${shape}`
  await p.close()
  return { name, outline, webp: await sharp(Buffer.from(url.split(',')[1], 'base64')).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toBuffer() }
})))
await b.close()
// Written last: the dev server reloads its pages when a still changes.
for (const f of files) {
  writeFileSync(`${out}${f.name}.webp`, f.webp)
  writeFileSync(`${out}${f.name}.json`, JSON.stringify(f.outline))
  console.log(f.name)
}
