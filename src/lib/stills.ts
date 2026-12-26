import type { ImageMetadata } from 'astro'
import { getImage } from 'astro:assets'
import { compositions, versions, type Composition } from '../data/versions'

interface Outline { w: number; pieces: { v: string; points: [number, number][] }[] }
const images = import.meta.glob<{ default: ImageMetadata }>('../stills/*.webp', { eager: true })
const outlines = import.meta.glob<{ default: Outline }>('../stills/*.json', { eager: true })

const alt: Record<Composition, string> = {
  burst: 'He sits on a stool, calm, while a mirror comes apart around him.',
  circle: 'He sits on a stool inside a ring of long mirror pieces hanging on wires.',
  pane: 'He sits with his back to us, facing one large cracked mirror.',
}

/** The still fallback: a picture of each arrangement and the outline of each piece, made by tools/stills.mjs. */
export async function stills() {
  const one = async (name: string) => {
    const img = images[`../stills/${name}.webp`]?.default
    const o = outlines[`../stills/${name}.json`]?.default
    if (!img || !o) return { src: 'data:,', w: name.endsWith('tall') ? 520 : 1580, pieces: [] as Outline['pieces'] }
    return { src: (await getImage({ src: img, width: img.width, height: img.height, format: 'webp', quality: 76 })).src, ...o }
  }
  return Promise.all(compositions.map(async c => ({
    view: c.id,
    alt: `${alt[c.id]} The pieces show ${versions.map(v => v.name).join(', ')}.`,
    wide: await one(`${c.id}-wide`),
    tall: await one(`${c.id}-tall`),
  })))
}
