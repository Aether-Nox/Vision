# Boardline validation report

26 December 2026 · Local evaluation build 4.1 · Recognition revision 4

**Decision.** Use classical CV by default and confirm every move. The browser and Android builds work locally. The data does not establish reliable unattended recording across sets, cameras or angles. Retain user correction, rejection and recalibration. Do not promote the optional model to default on these measurements.

## Deliverables

| Asset | Bytes | Contents |
| --- | ---: | --- |
| [Browser core](../release/boardline-core.zip) | 15,826,322 | Static site with local OpenCV, python-chess and Stockfish |
| [Browser with ML](../release/boardline-with-ml.zip) | 32,708,535 | Adds optional ONNX Runtime Web and two pretrained networks |
| [Android core](../android/boardline-core.apk) | 15,472,806 | Local WebView app with no model weights |
| [Android with ML](../android/boardline-dist.apk) | 32,897,588 | Same game and review code, optional on-device inference |

[SHA-256 manifest](../release/checksums.json) · [Source and run instructions](../README.md) · [Phase report](IMPLEMENTATION_PLAN.md) · [Recognition change ledger](../reports/CHANGELOG.md)

The ZIP sizes measure the archives, not the actual transfer over a particular host. Uncompressed static assets were about 32.8 MB core and 67.3 MB with ML. The models total 12.23 MB. The [parity test](../reports/diagnostics/parity-v41.log) compared every shared source file byte-for-byte across the web source, built directories, ZIPs and both APKs. APK signatures verified with Android build-tools 35.0.0. Both packages are local debug builds.

## 1. Development evidence

All work influenced by test-assets/acceptance-video.mp4 is development-tuned. The recording is 478×850, approximately 94.57 seconds and one physical setup. Its SHA-256 remains 60d6aba23b7005b3611f7123bc7448c2f85dd710229e081cc8e7334092d32064. All coordinates, turns, timestamps and expected sequences from the clip live in the evaluation harness. The recognizer receives pixels, timestamp, user orientation and optional calibration. It has no recording-specific branch.

### Continuous playback

The two final recognition runs each proposed all seven annotated moves in order. The Edge test harness compared each line with the manually read labels before it pressed Confirm. It never supplied a missing move. This exercises the confirmation policy, not automatic game recording. First replay included d7d5 at 36.6 s and the second at 28.4 s, showing sensitivity to sampling. The sequence was 1. d4 d5 2. Nc3 Nf6 3. Bf4 e6 4. Nf3.

- [Run A](../reports/diagnostics/replay-v4.log) and [run B](../reports/diagnostics/replay-v4-repeat.log) both reached the same confirmed position.
- [Earlier continuous run](../reports/diagnostics/replay-v21.log) stopped after two moves. [Revision 3](../reports/diagnostics/replay-v3.log) reached seven and [its repeat](../reports/diagnostics/replay-v3-repeat.log) reached two. A smooth shadow made the emptied source square uncertain. Revision 4 checks vertical and horizontal edge evidence before relaxing the flat-region texture limit.
- A separate [seek at 17 seconds](../reports/diagnostics/edge-v4.log) timed out on a false obstruction. The [repeated test](../reports/diagnostics/edge-v4-repeat.log) passed directly. The [final 4.1 run](../reports/diagnostics/edge-v41.log) required explicit recalibration after the seek, then confirmed the correct move. Seeking remains less dependable than continuous playback.

### Three-mode comparison

Eight clear windows and four obstructed windows were evaluated using three frames each. The move test starts each window from its labeled previous position. It is easier than continuous tracking. Abstentions count against occupancy and suggestion accuracy.

| Mode | Occupancy | Complete occupancy boards | Correct unique suggestions | Obstructed windows withheld | Mean ms/frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| Classical | 510/512 | 6/8 | 7/7 | 4/4 | 47.5 |
| ML only | 397/512 | 0/8 | 0/7 | 4/4 | 1,225.0 |
| Hybrid | 437/512 | 0/8 | 0/7 | 4/4 | 389.2 |

All three used the same detector. All eight clear windows produced grids with mean approximate corner error 2.82 px. ML-only failed to find supported moves. Hybrid reported disagreement in all eight clear windows. Motion can suppress a window independently of hand recognition. The ML-only result is not evidence of a standalone hand detector. ML and hybrid each had zero exact 13-class boards, with macro F1 0.170 and 0.173 respectively. Classical CV does not claim direct 12-piece classification.

Measured on Intel Core i5-13500H, Windows, Node 26.2.0, CPU WASM. The peak Node process memory was 196.12, 281.14 and 271.76 MiB for CV, ML and hybrid respectively. Timing excludes video decode, rules and UI. Other tests ran concurrently, so raw timing differences between ML and hybrid cannot be attributed to fusion. [Detailed timing](../reports/history/v4/SUMMARY.md) · [Class metrics and individual lines](../reports/history/v4/comparison.json) · [Raw CV](../reports/history/v4/cv.json) · [Raw ML](../reports/history/v4/ml.json) · [Raw hybrid](../reports/history/v4/hybrid.json).

## 2. Separate external evaluation

Five previously unseen photos were selected by filename after freezing revision 4. The only subsequent application change was Android event persistence. The two [CHESSReD examples](https://github.com/VedPatel10/chessCV/tree/25aaf3629e8afffaa0c461d4621937b728eee2b1/images) and first three [photoChess corner-test images](https://github.com/Gabrocecco/photoChess/tree/792ede4ac77ce4d80689bcaf5bb90114a6c81cf5/datasets/corners_labeled/test) cover only a few distinct setups. Manual occupied-square annotations preceded scoring and were independent of detector predictions. There was no second human annotator, and overlap with third-party model training cannot be excluded. The images were not used to adjust the recognizer.

| Image | Automatic corner error | CV | ML only | Hybrid | CV with supplied corners |
| --- | ---: | ---: | ---: | ---: | ---: |
| Diagonal midgame | 48.1 px | 26 | 26 | 26 | 62 |
| Oblique midgame | 4.7 px | 56 | 56 | 60 | 56 |
| One piece | 2.5 px | 63 | 64 | 63 | 62 |
| Empty green board | 6.8 px | 63 | 64 | 63 | 63 |
| Sparse green board | 7.4 px | 54 | 61 | 60 | 55 |
| Correct occupancy out of 320 | | **262** | **271** | **272** | **298** |

Each row contains 64 cells. The automatic grid on the diagonal image was offset and its starting corner differed from the manual ordering. A high alignment score did not mean correct correspondence. Automatic full occupancy boards were 0/5 for CV, 2/5 for ML, and 0/5 for hybrid. The two exact ML results were the simplest scenes. With supplied corners the totals were 298/320, 310/320 and 309/320. These are occupancy measurements, not confirmed FEN, game accuracy or generalization to new videos. None of the stills can create a move by itself.

[Source manifest](../tests/external-v4.json) · [Manual labels](../tests/annotations-v4.json) · [Raw evaluation](../reports/external-v4.json) · [Frozen recognition hashes](../reports/history/v4/freeze.txt) · [Final build hashes](../reports/history/v41/freeze.txt).

The first, separately frozen [revision 3 evaluation](../reports/external-v3.json) is preserved. It used an [overhead photo](https://github.com/andrefakhoury/chess-board-recognition), an [occluded demo board](https://github.com/rotemarie/chessboard-recon) and [three challenging scenes](https://github.com/Elucidation/chessboarddetect/tree/ece9f9dafd1376e37b1462570e3b49d82c5e8ffc/saddle). Classical occupancy was 63/64 and 43/54 visible squares respectively. The steep scene had 39 px mean corner error, and the ornate set and partial multi-board scene were rejected. [Revision 4 on these same photos](../reports/regression-v4.json) is regression evidence only.

## 3. Application, failure and recovery evidence

- [Final unit suite](../reports/diagnostics/unit-v41.log) passed six Python tests plus synthetic CV fixtures for four orientations, three contrasts, perspective with supplied corners, blank frames, drift and temporal gaps. Fifteen fusion scenarios and model output checks passed. All 13 labels were exercised in the contract, not all recognized correctly on real boards.
- [Edge tests](../reports/diagnostics/edge-v41.log) exercised video, single-image input, confirmation, confirmed-only Stockfish, two principal variations, missing camera permission, optional CPU inference, offline restore, undo, observation correction and hybrid after network disconnection. A 390×844 viewport check passed. That is desktop emulation.
- Seven [temporary worker fault cases](../reports/diagnostics/browser-faults-v3c.log) preserved confirmed FEN in 7/7 with zero automatic transitions. Missing, invalid, stalled or simulated allocation failures fell back to CV. A CV fault used ML. Dual failure and conflict entered recovery. Return to stable CV after manual mode change ranged from 0.57 to 4.83 s, mean 1.29 s. These were injected tests on the prior revision, not automatic-recovery timing. [Initial injection](../reports/diagnostics/browser-faults-v3.log) incorrectly produced timeouts and [persistent faults](../reports/diagnostics/browser-faults-v3b.log) could not recover while the CV failure remained active.
- Android 35 x86_64 emulator, WebView 124.0.6367.219. Early worker subrequests failed under WebView interception. A loopback asset server restored local imports. The APK recognized a [pending video move](../reports/diagnostics/android-v4-core.png), accepted it and produced [Stockfish lines](../reports/diagnostics/android-v4-confirm.png). A [separate rejection](../reports/diagnostics/android-core-v3-rejected.png) retained history. A rapid APK replacement restored an older localStorage entry. Revision 4.1 now synchronously commits the validated log to Android private preferences. [Before replacement](../reports/diagnostics/android-v41-before.png) and [after replacement](../reports/diagnostics/android-v41-after.png) show the same two moves and FEN. An accidental [non-board image](../reports/diagnostics/android-v41-hybrid.png) produced grid loss with state intact. The [correct image](../reports/diagnostics/android-v41-models.png) brought both engines online. Android package memory snapshots are in reports/diagnostics. They exclude separate WebView renderer processes and are not peak device memory.
- The original benchmark files, intermediate variants and diagnostic logs remain in reports/. Early command failures without captured logs are summarized in [early failures](../reports/diagnostics/early-failures.md).

## 4. Unverified or incomplete

Independent move reconstruction on a second recording, real webcam and phone camera reliability, long-term calibration stability, physical mobile browsers, Android hardware, iOS, native GPU acceleration, battery, thermals, peak Android RAM, GPU usage and VRAM are **NOT MEASURED**. Confidence calibration, real-world false acceptance rates, unknown hand detection and independent whole-game recovery rates remain unverified. No completed training run, custom weights or quantization is claimed.

The system is a human-reviewed recorder. Interrupted sequences may require manual entry. Physical identity follows confirmed moves and cannot detect same-type substitutions. No app can infer arbitrary castling rights or en passant history from one board photograph. Set the FEN explicitly. For steep or uncertain views, verify the rectified preview, mark the four playing corners or reposition the camera before accepting any suggestion.
