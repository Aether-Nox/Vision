# Development windows

All results here use the development recording. The intermediate frames establish stability. Each clear window is scored once on the final observation. Move replay starts from the manually labelled preceding game state.

| Mode | Grid | Occupancy | Complete occupancy | Unique correct line | Abstained moves | Obstructed windows blocked | Mean ms / frame |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cv | 8/8 | 507/512 | 4/8 | 6/7 | 1/7 | 4/4 | 59.3 |
| ml | 8/8 | 397/512 | 0/8 | 0/7 | 7/7 | 4/4 | 1244.5 |
| hybrid | 8/8 | 437/512 | 0/8 | 0/7 | 7/7 | 4/4 | 1205.9 |

The grid column measures detections on positive examples. Occupancy counts unknown and conflicts as errors. Complete occupancy requires 64 matches. The camera ground truth does not establish physical instance identity.

| Mode | Startup ms | Model load ms | Grid ms | Inference ms | FPS | Peak MiB | CPU % of one core | Corner error px |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cv | 209.23 | – | 50.68 | 0 | 16.88 | 180.54 | 126.62 | 2.82 |
| ml | 399.45 | 251.69 | 124.11 | 1114.33 | 0.8 | 251.57 | 101.84 | 2.82 |
| hybrid | 431.46 | 241.46 | 114.3 | 1071.09 | 0.83 | 277.77 | 100.28 | 2.82 |

Peak memory is the Node process high-water mark. Latency excludes decoding, chess search and UI. CPU is accumulated process time divided by wall time. See comparison.json for per-class and per-transition results.