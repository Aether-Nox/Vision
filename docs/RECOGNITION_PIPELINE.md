# Recognition pipeline

## Measurement

An input is resized with preserved aspect ratio to at most 960 pixels on the long side. The default capture interval is 240 ms. The frame queue drops work when busy. Transparent initial video frames are retried. Orientation is a user choice in quarter turns, never inferred from position or piece color. Board-local order runs from a8 through h1. Input corner order is image top left clockwise, excluding decorative edges. project and transform expose reversible point mapping between input and normalized coordinates.

OpenCV converts RGBA to gray and applies a 3×3 Gaussian filter. Candidate quadrilaterals come from Otsu thresholds, Canny, adaptive thresholds and closed borders. A fallback searches alternating junctions, fits regular lattices with RANSAC and extrapolates corners from internal grid intersections. Signed contrast on each side of alternating transitions scores both axes. Automatic corners receive finer local refinement. Manual points still need geometric and alignment checks. Each frame rechecks alignment, with periodic rediscovery. Large detected drift discards visual references and suspends search. Small shifts can go undetected. Strong perspective can produce a plausible but displaced lattice.

Rectification defaults to 400×400. Common inspection measures light, sharpness and motion. Each square samples a 16×16 lattice. The classical engine uses per-parity rim colors, a local reference, foreground coverage, relative luminance, texture, horizontal edge density and off-palette rim coverage. Its features remain inspectable in Diagnostics. The stable reference stores visual samples for occupied-to-occupied changes only after a matching layout or an accepted suggestion. There is no automatic training on corrections.

## Evidence and timing

Dot indicates visually empty. Hash indicates occupied with unknown identity. Piece symbols are FEN letters. Question mark is unknown, tilde is obstructed, exclamation mark is conflict. An unavailable observation never becomes empty. Confidence is a heuristic or uncalibrated neural score, not a measured probability. No automatic acceptance threshold is claimed.

The optional model consumes normalized RGB square and context crops, padded outside the rectified image. It runs occupied-vs-empty inference, then classifies only its own confident occupied tiles into 12 symbols. Low type confidence preserves occupancy. ML-only never calls the classical occupancy classifier. It shares geometry, light, blur and temporal motion checks. The network has no independent hand class. Stationary hands can fool it. Identical input arrays may reuse a bounded, timestamped measurement. Model import, inference and allocation errors can fall back to CV. Backend preference is WASM CPU with optional WebGPU and CPU initialization fallback.

Fusion discards stale or malformed samples and gates poor geometry. A covered square vetoes review, and contradictory occupancy stays visible as conflict. When both providers agree, the lower score is retained. A single usable provider supplies its own evidence. The four operational modes are FULL_HYBRID, CLASSICAL_CV_FALLBACK, ML_ASSISTED and SAFE_RECOVERY. A changed scene, gap or obstruction resets stability. The default requires three frames and 420 ms of stability, with a maximum 1,800 ms gap. The rolling consensus marks conflicting recent readings unknown. Hybrid and ML invoke inference on stable observations or stills. ML startup can exceed the temporal window.

## Legal search and confirmation

For each legal successor, compare all known cells to the hypothetical copy. Reject known contradictions. Every net changed square must be seen. A capture needs destination identity or visual replacement evidence. Search prefers moves touching observed mismatches. The default is two plies, 1,500 nodes and 650 ms. A cutoff is reported. Only the first matching depth is returned. Capture, castling, en passant, promotion and underpromotion use python-chess. Equal occupancy after promotion leaves multiple choices for review.

Review freezes suggestions and displays candidate FEN separately. No suggestion or user correction silently commits anything. Confirm validates a pending line, manual validates entered UCI, reject drops a proposal, undo pops one accepted ply, and setup checks a new FEN. Identity tracking replays accepted events to maintain paths, castling partners, captures and promotion lineage. It cannot resolve visually identical physical substitutions. Stockfish only receives the confirmed FEN.
