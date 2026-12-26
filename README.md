# Boardline

An offline, review-first recorder for physical chess. Classical OpenCV is the default. Stockfish runs locally on the last position the user accepted. Review the [validation report](docs/FINAL_REPORT.md) before relying on the recognizer. Steep views, tall pieces and occlusion are known failure cases.

## Run the prepared project

Use Node.js and run `npm start` here, then open [Boardline](http://127.0.0.1:4173/). Use `npm run start:ml` for the build with optional models. Both start with classical recognition. The bundled server listens only on loopback. Stop it with Ctrl+C. On Windows use `npm.cmd` if PowerShell blocks npm.ps1.

1. Check the physical setup. Confirm the standard start or use **Set position** to enter a valid FEN. The initial diagram is only a preview.
2. Choose where White sits in the source and select **Use camera** or **Open file**. Use a steady, near-overhead view with good light and all playing squares visible. For the supplied recording select **On left**, **Try the supplied recording**, then **Play**.
3. Check the outline and **Rectified view**. If necessary select **Mark corners** and tap the four inside corners clockwise from image top left. Recalibrate after moving the camera. The homography must still pass a grid check.
4. **Prediction** shows visual evidence. Tap a square for individual scores and a correction menu. Correcting a reading is recorded separately from confirming a game move. Recalibrate to discard a frozen correction and resume observation. A still image cannot generate a temporal move suggestion.
5. Review candidates against the board. Video pauses when a suggestion appears. Confirm or reject, then press Play to continue. For a missed move use the manual UCI form, e.g. e2e4 or a7a8n. Undo removes the latest confirmed ply. Set position starts a new segment and retains the old PGN.
6. **Analyze position** sends the confirmed FEN to Stockfish. **Diagnostics** shows the engine mode, raw measurements, scores, and conflicts. Switching engines restarts observation. Try ML or hybrid only with the larger bundle. The optional model does poorly on several physical sets.

Browser history is stored in origin-local storage. Export the event log before clearing site data. The diagnostic ring holds up to 120 entries in memory. Raw camera frames are not uploaded or logged by the app.

## Builds

Prepared artifacts are listed in [checksums](release/checksums.json). The two browser ZIPs contain static files for HTTP serving. Do not open index.html via file://. For a phone browser serve the extracted files over HTTPS with the correct JS, MJS and WASM MIME types. Allow the service worker to finish caching. Enable optional inference once while connected to populate its cache. The private sample recording is excluded from all bundles.

Android APKs are debug-signed test builds sharing an application ID. The smaller APK omits the ML runtime and both weights. The larger APK includes them but still defaults to classical CV. On-device inference needs a modern Android System WebView. Browser file export through a blob download has not been verified in the APK.

## Rebuild

Node 26.2.0 and npm 11.13.0 were used. From the workspace run the following commands. The build scripts use curl and tar only if an asset is missing. No system Python installation is needed at runtime.

```sh
npm ci --ignore-scripts
npm run build
npm run build:ml
```

For Android, set JAVA_HOME to JDK 17 and ANDROID_HOME to an SDK with platform android-35 and build-tools 35.0.0. Use PowerShell from the project root. Keep the local debug keystore private.

```powershell
./android/build.ps1
./android/build.ps1 -WithML
node scripts/release.cjs
```

See [benchmark commands](docs/BENCHMARKING.md), [architecture](docs/ARCHITECTURE.md), [recognition pipeline](docs/RECOGNITION_PIPELINE.md), [decisions and dependencies](docs/TECHNICAL_DECISIONS.md), and [implementation checklist](docs/IMPLEMENTATION_PLAN.md).
