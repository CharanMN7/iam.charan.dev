import type { ImageMetadata } from 'astro'
import { getImage } from 'astro:assets'
import { versions } from '../data/versions'

const files = import.meta.glob<{ default: ImageMetadata }>('../photos/*.{jpg,jpeg,png,webp,avif}', { eager: true })
const find = (id: string) => {
  const hit = Object.entries(files).find(([p]) => p.split('/').pop()!.replace(/\.\w+$/, '') === id)
  if (!hit) throw new Error(`src/photos has no picture called "${id}"`)
  return hit[1].default
}

const size = async (src: ImageMetadata, width: number, quality = 72) => {
  const w = Math.min(width, src.width)
  return (await getImage({ src, width: w, height: Math.round((w * src.height) / src.width), format: 'webp', quality })).src
}

export interface Photo { small: string; large: string; ratio: number }

export async function photos() {
  const worlds: Record<string, Photo> = {}
  for (const v of versions) {
    const src = find(v.id)
    worlds[v.id] = { small: await size(src, 900), large: await size(src, 1800, 78), ratio: src.width / src.height }
  }
  const sitter = async (id: string) => {
    const src = find(id)
    return { small: await size(src, 560, 80), large: await size(src, 1000, 82), ratio: src.width / src.height }
  }
  return { worlds, sitter: await sitter('sitter'), back: await sitter('sitter-back') }
}
