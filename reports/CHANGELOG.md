# Recognition change ledger

All changes through the development freeze are development-tuned. The entire acceptance video is a development recording. No file in the initial report set is independent test evidence.

| Stage | Changes | Preserved evidence |
| --- | --- | --- |
| Initial | OpenCV grayscale, 3×3 blur, Otsu, Canny and adaptive contours. Inset search with signed checker alignment. | initial.json, all missed |
| Closed | Added 9×9 closing and inverse Otsu outlines. | contours.json, all missed |
| Lattice | Added alternating saddle junctions, repeated lattice search and RANSAC homography fallback. | lattice.json |
| Relative | Local reference if rim matches centre. Relative luminance feature for dark pieces. | relative.json, ml-initial.json |
| v1 | Added texture and edge relief, conservative 3-frame consensus and conflict veto. Shared orientation mapping. Edge startup now resolves OpenCV runtime object and retries transparent decoder frames up to 8 times at 125 ms. | cv.json, ml.json, hybrid.json and history/v1, including settings and source |
| v2 | Added automatic corner refinement over signed transitions at ±0.045 squares after coarse detection. Coordinate descent with decreasing step in fractions of cell width. Manual points stay unchanged. No changes to classification thresholds. | See history/v2 and diagnostics |

Manual labels and times appear only in the test harness. Reports include early raw single-frame measurements and later three-frame windows, so the rows are not all comparable.
| v2.1 | Moved algebraic index names to shared worker configuration to fix ML worker startup. No feature, mapping, threshold or geometry changes. | diagnostics/edge-ml-debug.log |
| v3 | Smooth-region exception for empty cells with foreground fraction below .02, zero detected horizontal edges, and centre-to-reference distance below half the texture threshold. Permits texture below 1.0 instead of .65 times the configured limit only for such cells. Reset previous exposure on source changes. No model changes. Invalidate pending review on observation correction, require orientation and keep corrections out of background updates. | history/v3, diagnostics/replay-v3.log |
| v4 | v3 continuous replay repeated at 2/7. Diagnostic sweep shifted the calibration horizontally through +/-5 px on a development frame. A flat source tile changed classification despite smooth gradients. At +5 the grid was rejected and the diagnostic probe itself raised TypeError accessing missing pixels. Added vertical neighbor edge density. For the smooth-region texture exception require both edge densities below .035, foreground below .10 and median delta below .6 × foreground threshold. No geometry, orientation, identity or model changes. No v3 external image used for this decision. Subsequent tests on those photos are regression only. | history/v4 |
| v4.1 | Android synchronous event storage after rapid APK replacement restored an older game. Only app.js storage calls and Android host changed. All measurement, reconstruction, fusion, classifier and threshold files identical to v4. | history/v41/freeze.txt |
