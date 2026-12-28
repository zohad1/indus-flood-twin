# Architecture

```text
sources ──► pipeline (Python) ──► ten .twin files ──► validate (Node) ──► index.json
                                        │
                                        ▼
                    store ──► worker ──► flow engine
                      │          │
                      ▼          ▼
                   report ◄── a frame for each hour ──► 3D model
```

## Folders

```text
pipeline/          Python: downloads the sources and writes the data files
  src/twin/        places, grid, sources, river, towns, pack, overview, build
packages/flow/     The simulation. No browser code, no dependencies
  src/             flow, walls, coarse, twin (reads a file), measure (people, area, match)
  validate.ts      Checks all districts against satellites
  compare.ts       The simpler methods of the decision record
apps/web/
  public/data/     The files that the pipeline wrote
  src/model/       Worker, and everything that knows three.js
  src/features/    start (rivers), twin (gauge, stage, report), store
  src/lib/         Words in two languages, addresses
  tests/e2e/       Playwright, on desktop and phone sizes
```

## Rules

- `packages/flow` imports nothing from the site.
- Only `src/model` knows three.js. React tells it what changed, and nothing else.
- Every sentence is in `words.ts`, in both languages. The type checker finds a missing one.
- The worker answers with the number of its run. Answers of an older run are thrown away.

## A data file

A `.twin` file is a compressed block: the length of the header, a header in JSON (names, towns, scale), and four grids of the same size.

| Grid | Type | Meaning |
| --- | --- | --- |
| ground, level | uint16 | Height of the land and of the normal river |
| people | uint16 | People who live in the cell |
| marks | uint8 | Bits: river, inside the district, flooded in reality, satellite looked here |

The ten files are about 3.4 MB together, and a visitor loads one at a time.

## Without a graphics card

If the model cannot be drawn, the gauge, the time, the towns and all numbers still work. The list of towns says everything in words, and "Build a ring" builds an embankment without a mouse.
