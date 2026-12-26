# Early failures, reconstructed from command output

- No previous source or tests. MSYS Python lacked pip. Registry lookup in the restricted environment returned ENOTFOUND. Recovered via pinned dependencies.
- Headless Edge inside the sandbox exited during startup. Separate sandbox server timed out. Moved to one test process with its own temporary browser context and loopback HTTP server.
- First browser run returned cv.matFromImageData is not a function. OpenCV's resolved worker module had to be bound explicitly.
- Next run saw RGBA 0,0,0,0 at pixel (90,205) on initial decode. Retried transparent frames. Verified a valid 478×850 frame after retry.
- Python dispatch rejected the provenance field source. Extended Evidence and replayed.
- Edge seek at 17 s reached 23.9 s with no supported legal line. Repeated output had 17 occupied cells at the beginning of the 64-square string instead of 16. Kept this case in the browser test. Affected square a6. Initial approximate grid alignment 0.91.
- Android AVD manager produced the wrong system image root. Corrected the test AVD path to SDK-relative android-35/default/x86_64. First adb query preceded device registration. API 35 subsequently booted.
- First Android core install succeeded but rules worker failed. See screenshot and follow-up logs.
