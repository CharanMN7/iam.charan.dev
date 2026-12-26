/**
 * Everything the page says and shows, in one file.
 *
 * Pictures are not listed here: drop a file named after the version's id into
 * src/photos (design.jpg, software.png …) and it replaces the drawn one.
 */
export interface Version {
  id: string
  name: string
  /** One line, in his own words. */
  line: string
  /** Only sites that answer. Leave it out and no link is shown. */
  url?: string
  /** Where his chest is in the picture, 0 to 1 from the left and from the top. That point sits in the middle of the shard. */
  focus?: [number, number]
}

export type Composition = 'burst' | 'circle' | 'pane'

export const person = {
  name: 'Charan Manikanta Nalla',
  intro: 'One person, nine versions. Pick a piece of the mirror.',
  instagram: { url: 'https://www.instagram.com/iam.charan.dev', handle: 'iam.charan.dev' },
}

/** The arrangement visitors get. */
export const composition: Composition = 'burst'
/** The switch between arrangements, for choosing one. Set to false once chosen. */
export const choosing = true

export const compositions: { id: Composition; name: string }[] = [
  { id: 'burst', name: 'Burst' },
  { id: 'circle', name: 'Circle' },
  { id: 'pane', name: 'Pane' },
]

const NEED = '[NEED: his line]'

export const versions: Version[] = [
  { id: 'design', name: 'Design', line: NEED, focus: [0.48, 0.37] },
  { id: 'software', name: 'Software', line: NEED, url: 'https://swe.charan.dev', focus: [0.5, 0.48] },
  { id: 'hardware', name: 'Hardware', line: NEED, url: 'https://hardware.charan.dev', focus: [0.5, 0.36] },
  { id: 'ai', name: 'AI', line: NEED, url: 'https://ai.charan.dev', focus: [0.44, 0.34] },
  { id: 'business', name: 'Business', line: NEED, url: 'https://business.charan.dev', focus: [0.52, 0.33] },
  { id: 'communities', name: 'Communities', line: NEED, url: 'https://communities.charan.dev', focus: [0.51, 0.32] },
  { id: 'education', name: 'Education', line: NEED, focus: [0.57, 0.33] },
  { id: 'japanese', name: 'Japanese', line: NEED, focus: [0.5, 0.48] },
  { id: 'charandev', name: 'charan.dev', line: NEED, url: 'https://charan.dev', focus: [0.5, 0.35] },
]
