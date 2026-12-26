# iam.charan.dev

One page: a person sits in the middle of a broken mirror, and each piece shows a different version of him. Pick a piece and the camera flies through the glass into it.

Built with Astro, React and Three.js. The page is plain HTML first: names, texts, links and a still picture of the mirror work without JavaScript, and the moving glass is added on top. Anyone who asks for reduced motion keeps the stills.

## Run it

```sh
npm install
npm run dev      # http://localhost:5210
npm run build    # checks types, then writes dist/
npm run preview  # http://localhost:5211
```

## Change what it says

Everything he might edit is in `src/data/versions.ts`: the name and intro, the Instagram link, and for each version its name, line and site. A version without a `url` shows no link.

Three arrangements are built: Burst, Circle and Pane. `?view=burst`, `?view=circle` and `?view=pane` open each one. When one is picked, set `composition` to it and `choosing` to `false`, and the switcher goes away.

## Change the pictures

The figures are drawings made for this site, and stand in until there are photos. `src/photos/README.md` says which files to drop in and at what size. Then refresh the stills, with the dev server running:

```sh
npm run stills
```

The drawings come from `tools/figures`, a small Go program with no dependencies: `cd tools/figures && go run . out/`.

## Where things are

| Path | What it does |
| --- | --- |
| `src/pages/index.astro` | the page, all of it real HTML |
| `src/mirror/shatter.ts` | how the mirror breaks: the shape and place of every piece |
| `src/mirror/glass.ts` | the glass itself: thickness, bevels, reflections |
| `src/mirror/scene.ts` | camera, movement, flying in and out |
| `src/mirror/Mirror.tsx` | pointer, keyboard, the address bar and Back |
| `src/stills/` | pictures and outlines for the still version, made by `npm run stills` |

The type is [Ysabeau](https://github.com/CatharsisFonts/Ysabeau) by Christian Thalmann, under the SIL Open Font License.
