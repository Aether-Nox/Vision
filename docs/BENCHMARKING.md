# Running and interpreting benchmarks

Start at the root with the dependencies and static assets prepared as in README. Python 3.14.3 was used for native rules tests. The Python executable needs the standard library, and tests import the unpacked chess package under assets/. The recognition and label paths are separate.

```powershell
npm.cmd test
npm.cmd run benchmark
npm.cmd run benchmark:external
npm.cmd run test:browser
npm.cmd run test:replay
npm.cmd run test:faults
node tests/parity.cjs
```

Use CHROMIUM_PATH to select an installed Chromium executable. The defaults target Windows Edge. For a fresh checkout the browser still-image test requires one decoded frame. The original workspace already contains assets/start.png. To recreate it use the following command.

```powershell
node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe -loglevel error -ss 1 -i test-assets/acceptance-video.mp4 -frames:v 1 assets/start.png
```

## Development data

tests/manifest.json records the SHA-256 digest, times, approximate playing-area corners, orientation, and move labels read from the source frames. tests/labels.py expands these manual annotations with chess rules, independently of visual output. This is a development session with one board and one camera. No portion is an independent test. The system has no recording-specific defaults.

scripts/bench.cjs checks the original source digest and decodes 36 frames, caching raw RGBA by timestamp. Each of eight clear and four obstructed windows spans three samples over 500 ms. Decoding precedes measurement. Each window starts with new geometry and timing state. The comparison runner evaluates identical frames with CV only, ML only or both. ML-only never calls classical occupancy. All providers are evaluated on every benchmark frame, unlike the event-driven UI. tests/compare.py counts the final consensus once per window, with unknown and conflict charged as misses. The 13-class macro averages include empty. A class with no predictions gets zero precision. Hash means occupied with no type, never a correctly identified piece.

Each move test starts from the labeled previous position. The continuous test instead drives Edge at normal playback speed, checking pending move sequences against annotations before pressing Confirm. No other observation corrections are made by that test. Wall time, CPU load, keyframes and browser scheduling can alter the sampled frames. Preserve reruns. npm run benchmark creates timestamped output under reports/runs. Keep previous data and use separate output names. No random augmentation or training is used. The OpenCV version and corner consensus implementation are pinned. No cross-platform bit equivalence is assumed.

## External still images

The v3 and v4 manifests list immutable image URLs. scripts/prepare.cjs --external --ml verifies cached photos and weights against historical SHA-256 values. tests/external.cjs verifies frozen source hashes before evaluation. Its default is the five final v4 images. Set DATASET=v3 to run the previous five as regression. The production request for idle frames is bypassed to measure raw still predictions, but stills always remain in recovery for move reconstruction.

The v4 annotation file records manual occupied base positions. CHESSReD positions were expanded using hand-placed quadrilaterals independent of detector output. For the three photoChess images the provided normalized corner-box centers and printed coordinates were used. Each photo is processed once automatically and once with explicit corners. Cyclic corner shift is minimized only for reporting localization error. Occupancy uses the original annotated turn, never a best-fitting rotation. These ten photos are few and clustered. They do not provide a statistical estimate of unseen-game reliability.

## Failure tests and diagnostics

tests/failure.cjs tests the fusion contract and invalid model paths. tests/resilience.cjs uses temporary browser contexts and synthetic nested worker responses or failures. It switches back to classical mode to measure recovery after a fault is removed. The 1.1-second injected timeout is test-only. A simulated allocation exception is not a real device memory-pressure test. The raw initial injection failures, persistent CV failure, subsequent temporary-fault run, early calibration failures, reports and evidence screenshots are retained in [diagnostics](../reports/diagnostics) and [history](../reports/history). Original reports remain at the top of reports/. The [change ledger](../reports/CHANGELOG.md) distinguishes versions.
