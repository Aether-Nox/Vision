# Architecture

The initial directory contained a single 20,328,064-byte video in test-assets. There was no app, Git metadata, source, framework, camera, chess rules, engine, classifier, label set, dependency lock, CI, or deployment process. Initial Python unittest discovery ran zero tests. The original file remains unchanged.

## Shared client

- web/index.html, style.css and app.js provide the responsive UI, browser media capture, orientation, timestamped frame transfer, review controls, and local event storage. Video uses the media timestamp. One frame is in flight at a time. Seek, source reset and mode change expire requests by generation. Camera disconnect preserves confirmed history.
- recognition.js owns calibration, stability, reference handling and engine selection. geometry.js and lattice.js handle OpenCV. classical.js and the nested ml-worker.js provide separate square observations. model.js is the ONNX adapter. fusion.js implements quality checks, conflict preservation and consensus. config.js is shared across workers.
- rules.js loads local Pyodide and unpacks python-chess. game.py is the authority in this worker. JSON is the language boundary. An observation is keyed by algebraic square and carries value, confidence, changed flag and provenance. A proposed line has ordered UCI moves, FEN, minimum changed-square score and unresolved count. A snapshot includes moves, pieces, physical lineages, captured list, previous FEN, current FEN, PGN, archived games and event log.
- stockfish.js creates a separate UCI worker for an accepted snapshot. Search stops on state changes or explicit cancellation. Missing Stockfish never gates recognition.
- scripts/build.cjs produces static core/ and dist/ bundles. scripts/server.cjs restricts local development serving to the selected bundle and an opt-in sample route. The generated service worker precaches the core and caches optional local assets on first use.
- Android Main.java provides runtime camera consent, the file picker and WebView. AssetServer.java serves APK assets on IPv4 loopback only. A persistent port keeps the WebView storage origin stable. The first asset-interception implementation failed for worker importScripts. The local server supplies the same URLs to nested workers, with no upload, game or inference API. Its Android INTERNET permission enables local sockets. Cleartext is enabled only for 127.0.0.1. Navigation away from the local app is blocked.

## Safety boundaries and recovery

Worker exceptions return degraded health or a recovery reason. There is a client watchdog for stuck recognition and a separate inference timeout. The rules worker owns pending lines and validates UCI on a copy before replacing its board. While a candidate is frozen it represents a historical observation for review. Physical changes during review are not tracked. Reject and recalibrate if the board changes. Corrections apply to the observation, and never rewrite historical moves. Explicit setup records a new segment. Session-relative IDs restart after an arbitrary reset because correspondence is unknown.

Storage is device-local and unencrypted. Durable state consists of accepted actions, rejections and user corrections. Raw unresolved observations live in a bounded session log and can be exported in a desktop browser. No cloud account, training service, or server-side engine is involved.
