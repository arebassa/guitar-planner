import { MetronomeClickEngine, type MetronomeBeatEvent } from './metronome-click-engine.service'
import type { MetronomeBeat, MetronomePreset } from '../../domain/metronome-preset'

function makePreset(overrides: Partial<MetronomePreset> = {}): MetronomePreset {
  return {
    id: 'mp-1',
    name: 'Test preset',
    mode: 'basic',
    timeSignature: '4/4',
    beats: FOUR_QUARTER_BEATS,
    rampEnabled: false,
    rampMode: null,
    rampOffsetBpm: null,
    startBpm: null,
    maxBpm: null,
    rampTrigger: null,
    rampInterval: null,
    rampIncrementBpm: null,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  }
}

const FOUR_QUARTER_BEATS: MetronomeBeat[] = [
  { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
  { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
  { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
  { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
]

// Minimal stand-ins for the handful of Web Audio nodes the engine's synth
// methods touch — jsdom has no real AudioContext, and real audio output
// isn't something a unit test can assert on anyway (see
// metronome-scheduler.spec.ts for the actual scheduling-math coverage).
// These fakes exist purely so start()/stop()/the synth switch don't throw
// and so gain values are inspectable.
function makeFakeParam(initial = 0) {
  return {
    value: initial,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  }
}

function makeFakeAudioContext() {
  const destination = {}
  return {
    currentTime: 0,
    sampleRate: 44100,
    destination,
    // Browsers create a new AudioContext 'suspended' whenever it isn't
    // created inside a synchronous user-gesture callback (autoplay policy)
    // — exactly what happens here whenever the metronome is started from a
    // Pre-Start Countdown or Quick Practice's auto-start effect, both of
    // which call engine.start() from a timer/effect, not a click handler.
    state: 'suspended' as AudioContextState,
    resume: vi.fn().mockResolvedValue(undefined),
    createGain: vi.fn(() => ({
      gain: makeFakeParam(1),
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    createOscillator: vi.fn(() => ({
      type: 'sine',
      frequency: makeFakeParam(0),
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    })),
    createBiquadFilter: vi.fn(() => ({
      type: 'bandpass',
      frequency: makeFakeParam(0),
      Q: makeFakeParam(0),
      connect: vi.fn(),
    })),
    createBuffer: vi.fn((_channels: number, length: number) => ({
      getChannelData: vi.fn(() => new Float32Array(length)),
    })),
    createBufferSource: vi.fn(() => ({
      buffer: null,
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    })),
    close: vi.fn().mockResolvedValue(undefined),
  }
}

class FakeWorker {
  onmessage: ((event: MessageEvent<{ type: string }>) => void) | null = null
  postMessage = vi.fn()
  terminate = vi.fn()

  tick(): void {
    this.onmessage?.({ data: { type: 'tick' } } as MessageEvent<{ type: string }>)
  }
}

class TestableEngine extends MetronomeClickEngine {
  readonly fakeAudioContext = makeFakeAudioContext()
  readonly fakeWorker = new FakeWorker()

  protected override createAudioContext(): AudioContext {
    return this.fakeAudioContext as unknown as AudioContext
  }

  protected override createWorker(): Worker {
    return this.fakeWorker as unknown as Worker
  }
}

describe('MetronomeClickEngine', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts the worker and creates a master gain node connected to destination', () => {
    const engine = new TestableEngine()
    engine.start(makePreset(), 60)

    expect(engine.fakeWorker.postMessage).toHaveBeenCalledWith({ type: 'start' })
    expect(engine.fakeAudioContext.createGain).toHaveBeenCalledOnce()
  })

  it('resumes a suspended AudioContext on start() — otherwise autoplay policy silently blocks all audio', () => {
    const engine = new TestableEngine()
    engine.start(makePreset(), 60)

    expect(engine.fakeAudioContext.resume).toHaveBeenCalledOnce()
  })

  it('emits one beat$ per scheduled click, in order, as the worker ticks', () => {
    const engine = new TestableEngine()
    engine.start(makePreset(), 60) // 1 click/second

    const received: MetronomeBeatEvent[] = []
    engine.beat$.subscribe((e) => received.push(e))

    // First tick: currentTime=0, lookahead 0.1s -> only the t=0 click is due.
    engine.fakeWorker.tick()
    vi.advanceTimersByTime(0)
    expect(received).toEqual([{ accent: true, bpm: 60, beatIndex: 0 }])

    // Advance the fake audio clock to just past the second click's due time.
    engine.fakeAudioContext.currentTime = 1.05
    engine.fakeWorker.tick()
    vi.advanceTimersByTime(0)
    expect(received).toEqual([
      { accent: true, bpm: 60, beatIndex: 0 },
      { accent: false, bpm: 60, beatIndex: 1 },
    ])
  })

  it('emits the Ramp-elevated effective bpm, not the base bpm, once a Ramp climbs (ADR-0066)', () => {
    const preset = makePreset({
      rampEnabled: true,
      rampMode: 'ceiling',
      rampOffsetBpm: 40,
      rampTrigger: 'bars',
      rampInterval: 1,
      rampIncrementBpm: 40,
    })
    const engine = new TestableEngine()
    engine.start(preset, 60) // starts at 20 bpm (3s/click), climbs to 60 after bar 0 (4 clicks)

    const received: MetronomeBeatEvent[] = []
    engine.beat$.subscribe((e) => received.push(e))

    engine.fakeWorker.tick() // t=0, still bar 0 -> bpm 20
    vi.advanceTimersByTime(0)
    expect(received).toEqual([{ accent: true, bpm: 20, beatIndex: 0 }])

    engine.fakeAudioContext.currentTime = 12.05 // bar 1's first click, bpm now held at 60
    engine.fakeWorker.tick()
    vi.advanceTimersByTime(0)
    // beatIndex wraps back to 0 — bar 1's first click is pulse 0 again.
    expect(received[received.length - 1]).toEqual({ accent: true, bpm: 60, beatIndex: 0 })
  })

  it('does not emit beat$ (or synthesize) for a silent cell', () => {
    const preset = makePreset({
      beats: [
        { subdivisionCount: 1, cells: [{ sound: 'silent', accent: false }] },
        { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
      ],
    })
    const engine = new TestableEngine()
    engine.start(preset, 60)

    const received: MetronomeBeatEvent[] = []
    engine.beat$.subscribe((e) => received.push(e))

    engine.fakeAudioContext.currentTime = 1.05
    engine.fakeWorker.tick()
    vi.advanceTimersByTime(0)

    // Only the second (click) cell produced a beat — the silent first cell
    // (t=0) never does, and createOscillator is only called for the click.
    // beatIndex 1 — it's the second entry in `beats[]`, even though it's the
    // first cell to ever emit a beat$ event.
    expect(received).toEqual([{ accent: false, bpm: 60, beatIndex: 1 }])
    expect(engine.fakeAudioContext.createOscillator).toHaveBeenCalledTimes(1)
  })

  it('stop() terminates the worker and disconnects the master gain', () => {
    const engine = new TestableEngine()
    engine.start(makePreset(), 60)
    const gainNode = engine.fakeAudioContext.createGain.mock.results[0]!.value as {
      disconnect: ReturnType<typeof vi.fn>
    }

    engine.stop()

    expect(engine.fakeWorker.postMessage).toHaveBeenCalledWith({ type: 'stop' })
    expect(engine.fakeWorker.terminate).toHaveBeenCalledOnce()
    expect(gainNode.disconnect).toHaveBeenCalledOnce()
  })

  it('setMuted(true) zeroes the master gain; unmuting restores the volume level', () => {
    const engine = new TestableEngine()
    engine.start(makePreset(), 60)
    const gainNode = engine.fakeAudioContext.createGain.mock.results[0]!.value as {
      gain: { value: number }
    }

    engine.setVolume(50)
    expect(gainNode.gain.value).toBeCloseTo(0.5)

    engine.setMuted(true)
    expect(gainNode.gain.value).toBe(0)

    engine.setMuted(false)
    expect(gainNode.gain.value).toBeCloseTo(0.5)
  })

  it('pause() then resume() forwards to the scheduler without throwing, and playback continues', () => {
    const engine = new TestableEngine()
    engine.start(makePreset(), 60)

    const received: MetronomeBeatEvent[] = []
    engine.beat$.subscribe((e) => received.push(e))

    engine.fakeWorker.tick() // click at t=0
    vi.advanceTimersByTime(0)
    expect(received).toHaveLength(1)

    engine.pause() // paused right as the t=0 click fires; next click was due at t=1
    engine.fakeAudioContext.currentTime = 50
    engine.fakeWorker.tick() // nothing should be due while paused
    vi.advanceTimersByTime(0)
    expect(received).toHaveLength(1)

    engine.resume() // shifts the pending click to 1 + (50 - 0) = 51
    engine.fakeAudioContext.currentTime = 50.05
    engine.fakeWorker.tick() // not due yet — still ~1s away
    vi.advanceTimersByTime(0)
    expect(received).toHaveLength(1)

    engine.fakeAudioContext.currentTime = 51.05
    engine.fakeWorker.tick()
    vi.advanceTimersByTime(0)
    expect(received).toHaveLength(2)
  })

  it('calling stop() without a prior start() is a no-op, not a throw', () => {
    const engine = new TestableEngine()
    expect(() => engine.stop()).not.toThrow()
  })
})
