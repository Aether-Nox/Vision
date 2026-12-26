// Parameters are provisional. Milliseconds unless otherwise noted.
globalThis.settings = {
  side: 400, maxInput: 960, interval: 240, minArea: .055, minGrid: .36,
  minContrast: 22, minSharp: 14, drift: .08, minLight: 20, maxLight: 235,
  smoothFraction: .10, smoothEdges: .035, fg: 23, texture: 11, change: 24, motion: 11, maxMoving: 8,
  frames: 3, stableMs: 420, maxGap: 1800, occlusionLimit: 0, freshness: 6500,
  minimum: .70, mlMinimum: .90, modelTimeout: 5500, retry: 15000,
  depth: 2, nodes: 1500, budget: 650, maxMissed: 1, confirm: 'manual',
  engineDepth: 15, engineMs: 1500, multiPV: 2, batch: 8, backend:'wasm'
}
const names=Array.from({length:64},(_,i)=>'abcdefgh'[i%8]+(8-(i>>3)))
