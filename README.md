# Indus Flood Twin

**Raise a river of Pakistan and watch where the water goes.** Then build an embankment, and see who gets the water instead. Ten real districts, simulated live in your browser. In English and Urdu.

**[Open indus-flood-twin.vercel.app](https://indus-flood-twin.vercel.app)**

[![CI](https://github.com/zohad1/indus-flood-twin/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zohad1/indus-flood-twin/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-17338f)](LICENSE)

![The Chenab rises 3 metres in Hafizabad. A new embankment keeps some people dry and floods others](docs/images/demo.webp)

> [!IMPORTANT]
> This is a model for learning, not a warning. For real warnings, follow the [Flood Forecasting Division](https://ffd.pmd.gov.pk) and [NDMA](https://www.ndma.gov.pk).

## What you can do

- **Raise the river** on a staff gauge, and follow the water for 48 hours.
- **Build an embankment.** It protects some people and pushes water to others. Both numbers are shown.
- **Ask any point** how deep the water is and when it came.
- **Compare with the real floods** of 2022 and 2025, as satellites saw them.

| Ten districts on five rivers | The real flood in yellow | On a phone, in Urdu |
| --- | --- | --- |
| ![The rivers, painted like a vine](docs/images/start.webp) | ![Model and satellite, together](docs/images/satellite.webp) | <img src="docs/images/phone.webp" alt="Nowshera in Urdu" width="220"> |

## How good is it?

Every district is checked against a real flood. *Match* is the area flooded in both, divided by the area flooded in either: 1 is perfect. The height of the river is the one that fits best, so this shows how well the *shape* of the flood fits. It is not a forecast.

| District | River | Flood | Best height | Match | Real flood that was found | Model flood that was real |
| --- | --- | --- | --- | --- | --- | --- |
| Nowshera | Kabul | 2022 | 5 m | 0.59 | 68% | 82% |
| Larkana | Indus | 2022 | 6 m | 0.60 | 71% | 79% |
| Sukkur | Indus | 2022 | 5 m | 0.45 | 96% | 45% |
| Sialkot | Chenab | 2025 | 3 m | 0.43 | 74% | 50% |
| Narowal | Ravi | 2025 | 3 m | 0.42 | 78% | 47% |
| Hafizabad | Chenab | 2025 | 2 m | 0.42 | 70% | 50% |
| Pakpattan | Sutlej | 2025 | 3 m | 0.40 | 91% | 42% |
| Kasur | Sutlej | 2025 | 2.5 m | 0.31 | 64% | 38% |
| Multan | Chenab | 2025 | 4 m | 0.31 | 55% | 42% |
| Chiniot | Chenab | 2025 | 2.5 m | 0.18 | 31% | 29% |

Chiniot is poor, and the site says so there. In 2022, heavy rain also fell on the land itself, so those three floods did not come only from the river.

**What it does not know:** real embankments and canals are narrower than its cells of 360 m. It has no rain, barrages or drains, and the river rises everywhere at once. Roofs and trees can hide how low a place is, so "dry" does not mean safe.

## How it works

- [Step by step, with the reasons](docs/how-it-works.md)
- [Architecture and folder rules](docs/architecture.md)
- [Four ways to flood a map, measured](docs/adr/0001-simulate-the-flow.md)
- [Data and licences](docs/data.md)
- [Design notes and references](docs/design.md)

Built with TypeScript, React, three.js, Web Workers and a Python data pipeline.

## Run it

You need Node 22.18 or newer. There are no accounts or keys, and the data is included.

```bash
git clone https://github.com/zohad1/indus-flood-twin.git
cd indus-flood-twin
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm test` | Tests the simulation, also against an exact solution |
| `npm run validate` | Floods all districts and compares them with satellites (about two minutes) |
| `npm run build && npm run test:e2e` | Uses the site in a browser, on desktop and phone sizes. Needs Chrome |
| `cd pipeline && uv run twin` | Builds the data again from the sources. Needs [uv](https://docs.astral.sh/uv/) |

## Help with the words

The Urdu was written with the help of AI. If a sentence sounds wrong to you, please open an issue. All texts are in [`words.ts`](apps/web/src/lib/words.ts).

## Licence

The code is [MIT](LICENSE). The data has [its own licences](docs/data.md).
