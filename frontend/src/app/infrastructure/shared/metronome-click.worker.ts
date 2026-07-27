/// <reference lib="webworker" />

/**
 * The Web Worker half of the lookahead scheduling technique (ADR-0063). Owns
 * nothing but a `setInterval` — deliberately dumb. Its only job is to keep
 * ticking on schedule even when the main thread is busy/throttled (a
 * backgrounded tab, a heavy GC pause), so the main thread's own scheduling
 * pass (which needs `AudioContext`, unavailable in a worker) never gets
 * skipped. Actual "when to schedule a click" math lives in
 * `MetronomeScheduler` on the main thread.
 */

const SCHEDULER_INTERVAL_MS = 25

let intervalId: ReturnType<typeof setInterval> | null = null

self.onmessage = (event: MessageEvent<{ type: 'start' | 'stop' }>) => {
  if (event.data.type === 'start') {
    if (intervalId !== null) return
    intervalId = setInterval(() => {
      self.postMessage({ type: 'tick' })
    }, SCHEDULER_INTERVAL_MS)
  } else if (event.data.type === 'stop') {
    if (intervalId !== null) {
      clearInterval(intervalId)
      intervalId = null
    }
  }
}
