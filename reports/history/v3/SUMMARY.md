# Development windows

All results here use the development recording. The intermediate frames establish stability. Each clear window is scored once on the final observation. Move replay starts from the manually labelled preceding game state.

| Mode | Grid | Occupancy | Complete occupancy | Unique correct line | Abstained moves | Obstructed windows blocked | Mean ms / frame |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cv | 8/8 | 508/512 | 5/8 | 7/7 | 0/7 | 4/4 | 48.6 |
| ml | 8/8 | 397/512 | 0/8 | 0/7 | 7/7 | 4/4 | 1116.0 |
| hybrid | 8/8 | 437/512 | 0/8 | 0/7 | 7/7 | 4/4 | 897.3 |

The grid column measures detections on positive examples. Occupancy counts unknown and conflicts as errors. Complete occupancy requires 64 matches. The camera ground truth does not establish physical instance identity.

| Mode | Startup ms | Model load ms | Grid ms | Inference ms | FPS | Peak MiB | CPU % of one core | Corner error px |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cv | 158.66 | – | 40.95 | 0 | 20.58 | 189.91 | 119.79 | 2.82 |
| ml | 357.12 | 199.14 | 110.84 | 999.6 | 0.9 | 245.96 | 101.47 | 2.82 |
| hybrid | 347.26 | 202.88 | 86.47 | 796.05 | 1.11 | 266.18 | 101.62 | 2.82 |

Peak memory is the Node process high-water mark. Latency excludes decoding, chess search and UI. CPU is accumulated process time divided by wall time. See comparison.json for per-class and per-transition results.