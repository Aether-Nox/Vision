# Decisions and dependencies

## Recommendation

Use classical CV with manual confirmation as the default. Treat system-level reliability as outcome D in the original brief. No engine has demonstrated dependable cross-board reconstruction. The hybrid approach can cover uncertain cells, but on the development clip it also rejected many boards through direct disagreement. Preserving those conflicts is preferable to suppressing them. The [final report](FINAL_REPORT.md) separates the datasets and failure cases.

## Runtime choices

The [OpenCV.js distribution](https://www.npmjs.com/package/@techstark/opencv-js) 4.11.0-release.1 and [Pyodide](https://github.com/pyodide/pyodide/tree/0.27.7) 0.27.7 run in separate Web Workers. The Pyodide package supplies CPython in WASM so the browser, Android and desktop test code use [python-chess](https://github.com/niklasf/python-chess) chess 1.11.2. Event logs and validation work without a Python server. The cost is a larger initial runtime. ZIP creation uses fflate 0.8.4. Stockfish.js 17.1.0 ships only its [single-threaded lite engine](https://github.com/nmrugg/stockfish.js). It keeps the CPU baseline and requires no shared memory headers.

The default APK leaves out both [ONNX Runtime Web](https://github.com/microsoft/onnxruntime/tree/v1.22.0) 1.22.0 and the weights. A shared WebView avoids duplicating legality, confirmation or model logic. Native OpenCV, ORT Mobile and Core ML remain possible future adapters. A native deployment would need separate parity tests. Browser WASM is the only measured ML backend. Chromium automation uses playwright-core 1.66.1. The optional Windows FFmpeg installer 4.1.0 is used only in evaluation. Other hosts can point FFMPEG at a local binary. No models, engines, video or user data are fetched from the network while running inference.

## Model assessment

The standard [MobileNetV3-Small weights](https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.mobilenet_v3_small.html) have ImageNet categories and cannot be used directly as 13 chess labels. [BetterTile](https://huggingface.co/advaycc/bettertile-chess-classifier) targets rendered boards. Neither was benchmarked as a physical classifier. No training or large detectors were justified by one development recording.

The selected optional [cstr physical photo classifiers](https://huggingface.co/cstr/chess-board-photo-onnx/tree/4690fd5418ff7c405a76d1c156077ecd865ac053) are pretrained MobileNetV3-Small networks under MIT. Their combined size is 12,229,023 bytes, above the approximate 10 MB target. The occupancy input is 100×100 and the type input is 100×200. ImageNet channel normalization and class order follow [CrispChess](https://github.com/crispstrobe/CrispChess/tree/main/lib/vision/photo). This implementation pads missing margins with black and crops in rectified orientation. It measures this adapter, not the upstream complete system. The supplied models have fixed spatial dimensions. The model card credits ChessCog renders, Samuel Ryan, Mukund Venkateswaran, Kurt Convey and Michael Deng's chess dataset, and Roboflow 100 chess pieces. Pretraining overlap with third-party evaluation photos cannot be ruled out.

Outputs are uncalibrated. The provisional confidence gates, local contrast heuristics and stability limits are recorded in web/config.js and reports/history. ECE, Brier score, a quantized variant, transfer training and comparisons with other runnable chess networks are NOT MEASURED. No real validation split exists for selecting calibrated thresholds. Collect separately consented sessions across cameras, boards and piece sets before training. Split by session and physical set before sampling. Keep both external photo sets out of tuning.

## Distribution

These are local evaluation builds. Stockfish and python-chess are GPL software, with license files included in vendor/. The tagged dependencies, source links and build scripts are retained here. Review third-party attribution, corresponding source obligations, and release signing before public distribution. No production signing keys or public deployment were created.
