# Implementation and remaining work

Every row records a delivered increment. Open validation work follows the table. No inherited functionality was removed.

| Phase | Inspection and implementation | Verification and remaining limits |
| --- | --- | --- |
| 0 | Inventory and original recording hash, architecture and planning documents | No prior implementation or tests. Zero tests discovered. |
| 1 | web/game.py uses chess 1.11.2, copies, position validation, events and lineage. | Six Python tests pass, including both castling sides, en passant, promotions, correction and undo. Substitution tracking across a reset remains unresolved. |
| 2 | Browser capture in app.js, OpenCV.js geometry.js and lattice.js, Android media adapters | Synthetic rotations, perspective and drift, video and manual corner runs. Oblique views remain unreliable. |
| 3 | classical.js features, palette references, change and time windows | Original contour failure and subsequent occupancy runs retained. Lighting limits remain provisional. |
| 4 | Rules dispatch and tests/compare.py | Development baseline ran before ML inference. See reports/initial.json through history/v4. |
| 5 | Inspected ImageNet and rendered-square alternatives. Selected cstr pretrained physical classifiers. | Only the selected models were executed. No custom dataset used for training. |
| 6 | model.js, ml-worker.js, optional ORT Web and pinned models | Independent CPU runs. Weak identity recognition. No calibration or device GPU validation. |
| 7 | fusion.js and recognition.js isolate providers and gate on health, instability, disagreement and occlusion | Synthetic scenarios and shared-window benchmark. All clear development hybrid windows abstained from moves. |
| 8 | Timeouts, retries, manual observation edits and fault tests | Seven temporary browser faults exercised. A persistent missing provider requires recovery or user action. |
| 9 | scripts/bench.cjs, tests/external.cjs, versioned reports | Three modes, timing and memory, two separately frozen external evaluations. No second independent game video. |
| 10 | Review UI, offline worker, Stockfish lite 17.1 and event archive | Edge, Android emulator, PGN, FEN, manual entry and two UCI variations. Android file export unverified. |
| 11 | scripts/build.cjs, android/build.ps1, scripts/release.cjs, tests/parity.cjs | Both APKs signed for debugging and both web bundles built. Shared source parity verified. Physical deployment validation remains open. |

## Follow-up checklist

- [ ] Collect untouched full games with independent annotations, especially dark pieces, variable lighting and multiple cameras.
- [ ] Test detection confidence on offset grids, perspective, stationary hands and long sequences. Investigate false obstruction after seeking.
- [ ] Validate actual live cameras, permission revocation, reconnects, constrained RAM and sustained thermal performance on physical hardware.
- [ ] Test mobile browsers on target devices, iOS, optional acceleration, WebView downloads, and platform-specific update and recovery behavior.
- [ ] Evaluate calibrated, smaller networks on disjoint sets if occupancy or identity benefits warrant it. Avoid tuning against the external evaluation photos.
- [ ] Prepare public release attribution, production signing and deployment only if required.
