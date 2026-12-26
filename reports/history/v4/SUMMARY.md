# Development windows

All results here use the development recording. The intermediate frames establish stability. Each clear window is scored once on the final observation. Move replay starts from the manually labelled preceding game state.

| Mode | Grid | Occupancy | Complete occupancy | Unique correct line | Abstained moves | Obstructed windows blocked | Mean ms / frame |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cv | 8/8 | 510/512 | 6/8 | 7/7 | 0/7 | 4/4 | 47.5 |
| ml | 8/8 | 397/512 | 0/8 | 0/7 | 7/7 | 4/4 | 1225.0 |
| hybrid | 8/8 | 437/512 | 0/8 | 0/7 | 7/7 | 4/4 | 389.2 |

The grid column measures detections on positive examples. Occupancy counts unknown and conflicts as errors. Complete occupancy requires 64 matches. The camera ground truth does not establish physical instance identity.

| Mode | Startup ms | Model load ms | Grid ms | Inference ms | FPS | Peak MiB | CPU % of one core | Corner error px |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cv | 125.21 | – | 40.27 | 0 | 21.07 | 196.12 | 132.56 | 2.82 |
| ml | 345.41 | 195.55 | 121.94 | 1097.79 | 0.82 | 281.14 | 100.55 | 2.82 |
| hybrid | 418.81 | 236.41 | 42.56 | 338.08 | 2.57 | 271.76 | 102.27 | 2.82 |

Peak memory is the Node process high-water mark. Latency excludes decoding, chess search and UI. CPU is accumulated process time divided by wall time. See comparison.json for per-class and per-transition results.