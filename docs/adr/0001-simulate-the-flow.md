# 1. Simulate the flow, in the browser, on the processor

**Status:** accepted, December 2026

## The question

The visitor raises a river. Which places get wet? There are quick ways to guess this from the height of the land, and slow ways that move the water.

## What was compared

Every method got the same land, and was scored in the same way against satellite pictures of the flood of 2025, in seven districts. Each could use its best river height.

| Method | Idea | Average match |
| --- | --- | --- |
| Flat | Everything below one water level is wet | 0.10 |
| Near | Below the level of the nearest part of the river | 0.16 |
| Reach | The same, but water must have a way to get there | 0.24 |
| **Flow** | Water moves from cell to cell, with speed and friction | **0.35** |

| District | Flat | Near | Reach | Flow |
| --- | --- | --- | --- | --- |
| Sialkot | 0.08 | 0.10 | 0.10 | 0.43 |
| Narowal | 0.17 | 0.36 | 0.36 | 0.42 |
| Hafizabad | 0.08 | 0.17 | 0.18 | 0.42 |
| Pakpattan | 0.15 | 0.24 | 0.41 | 0.40 |
| Kasur | 0.02 | 0.04 | 0.33 | 0.31 |
| Multan | 0.15 | 0.18 | 0.20 | 0.31 |
| Chiniot | 0.03 | 0.06 | 0.13 | 0.18 |

"Reach" is as good on the Sutlej, and in Larkana (2022) it is better: 0.80 against 0.60. That flood grew for weeks, and 48 hours may be too short to fill such a wide plain. But only the flow knows *when* water comes, and what an embankment does.

`node packages/flow/compare.ts` prints the numbers of the simple methods, and `npm run validate` those of the flow.

## Where to compute it

| | Server | Ready-made maps | Graphics card | **Worker on the processor** |
| --- | --- | --- | --- | --- |
| Costs per visitor | Yes | None | None | None |
| Embankments of the visitor | Yes | No | Yes | Yes |
| Same code in tests and on the site | Yes | Yes | No | Yes |
| Works on every device | Yes | Yes | Not always | Yes |
| 48 hours of flood | Seconds, plus the network | At once | Fastest | 3 to 9 seconds |

The last row was measured only for the worker, on one laptop.

## How fine

Hafizabad, on one processor core:

| Cell | Time | Match |
| --- | --- | --- |
| 180 m | 39 s | 0.45 |
| **360 m** | **5 s** | **0.43** |
| 540 m | 1.7 s | 0.42 |

This was measured before towns were taken down to street level, which changed the match of Hafizabad by 0.01.

## Decision

A local inertial model ([Bates and others, 2010](https://doi.org/10.1016/j.jhydrol.2010.03.027)), the kind used in LISFLOOD-FP, on cells of 360 m, in a Web Worker. The land is drawn at 180 m.

## Consequences

- One engine of about 200 lines runs in the tests, in the check against satellites, and on the site.
- Water appears while it is computed, so nobody waits for the end.
- Embankments are higher edges between cells. They can be thinner than a cell, but the site only knows those that the visitor builds.
