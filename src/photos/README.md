# Pictures

One file per version, named after its id in `src/data/versions.ts`. Any of jpg, png, webp or avif; the build makes the sizes.

| File | What | Size |
|---|---|---|
| `design`, `software`, `hardware`, `ai`, `business`, `communities`, `education`, `japanese`, `charandev` | that version of him, with its own surroundings | landscape 3:2, 1800 px wide or more, him near the middle and not touching the edges |
| `sitter` | him sitting, from the front, cut out | png or webp with a transparent background, 1100 × 1400, feet near the bottom |
| `sitter-back` | the same from behind (only the Pane arrangement uses it) | as above |

Replace a file, then set `focus` in `versions.ts` to where his chest is. After any change, run `npm run stills` (with `npm run dev` running) so the still fallback matches.

The files here now are drawings made by `tools/figures`: one made-up figure in nine poses. They are nobody's likeness.
