import {
  MetronomeScheduler,
  cellDurationSeconds,
  computeEffectiveBpm,
  flattenBeats,
} from './metronome-scheduler'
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

describe('flattenBeats', () => {
  it('flattens one entry per cell, tagging each with its pulse subdivisionCount', () => {
    const beats: MetronomeBeat[] = [
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
      {
        subdivisionCount: 2,
        cells: [
          { sound: 'click', accent: false },
          { sound: 'silent', accent: false },
        ],
      },
    ]
    expect(flattenBeats(beats)).toEqual([
      { cell: { sound: 'click', accent: true }, subdivisionCount: 1, beatIndex: 0 },
      { cell: { sound: 'click', accent: false }, subdivisionCount: 2, beatIndex: 1 },
      { cell: { sound: 'silent', accent: false }, subdivisionCount: 2, beatIndex: 1 },
    ])
  })

  it('returns [] for an empty beats array', () => {
    expect(flattenBeats([])).toEqual([])
  })
})

describe('cellDurationSeconds', () => {
  it('divides the pulse duration (60/bpm) evenly across subdivisions', () => {
    expect(cellDurationSeconds(60, 1)).toBeCloseTo(1, 10)
    expect(cellDurationSeconds(60, 2)).toBeCloseTo(0.5, 10)
    expect(cellDurationSeconds(120, 4)).toBeCloseTo(0.125, 10)
  })

  it('falls back to 60 bpm / 1 subdivision for non-positive inputs', () => {
    expect(cellDurationSeconds(0, 1)).toBeCloseTo(1, 10)
    expect(cellDurationSeconds(-10, 1)).toBeCloseTo(1, 10)
    expect(cellDurationSeconds(60, 0)).toBeCloseTo(1, 10)
  })
})

describe('computeEffectiveBpm', () => {
  it('returns baseBpm unchanged when rampEnabled is false', () => {
    const preset = makePreset({ rampEnabled: false })
    expect(computeEffectiveBpm(preset, 120, 10, 100)).toBe(120)
  })

  describe('ceiling mode', () => {
    it('starts at baseBpm - offset and climbs toward baseBpm as bars elapse', () => {
      const preset = makePreset({
        rampEnabled: true,
        rampMode: 'ceiling',
        rampOffsetBpm: 20,
        rampTrigger: 'bars',
        rampInterval: 4,
        rampIncrementBpm: 5,
      })
      expect(computeEffectiveBpm(preset, 100, 0, 0)).toBe(80)
      expect(computeEffectiveBpm(preset, 100, 3, 0)).toBe(80) // interval not reached yet
      expect(computeEffectiveBpm(preset, 100, 4, 0)).toBe(85)
      expect(computeEffectiveBpm(preset, 100, 8, 0)).toBe(90)
    })

    it('holds at baseBpm once the ceiling is reached, never overshooting', () => {
      const preset = makePreset({
        rampEnabled: true,
        rampMode: 'ceiling',
        rampOffsetBpm: 20,
        rampTrigger: 'bars',
        rampInterval: 4,
        rampIncrementBpm: 5,
      })
      expect(computeEffectiveBpm(preset, 100, 100, 0)).toBe(100)
    })
  })

  describe('floor mode', () => {
    it('starts at baseBpm and climbs toward baseBpm + offset', () => {
      const preset = makePreset({
        rampEnabled: true,
        rampMode: 'floor',
        rampOffsetBpm: 30,
        rampTrigger: 'bars',
        rampInterval: 2,
        rampIncrementBpm: 10,
      })
      expect(computeEffectiveBpm(preset, 90, 0, 0)).toBe(90)
      expect(computeEffectiveBpm(preset, 90, 2, 0)).toBe(100)
      expect(computeEffectiveBpm(preset, 90, 4, 0)).toBe(110)
      expect(computeEffectiveBpm(preset, 90, 100, 0)).toBe(120) // holds at ceiling
    })
  })

  describe('manual mode', () => {
    it('climbs from startBpm to maxBpm, ignoring baseBpm entirely', () => {
      const preset = makePreset({
        rampEnabled: true,
        rampMode: 'manual',
        startBpm: 60,
        maxBpm: 120,
        rampTrigger: 'bars',
        rampInterval: 1,
        rampIncrementBpm: 20,
      })
      expect(computeEffectiveBpm(preset, 999, 0, 0)).toBe(60)
      expect(computeEffectiveBpm(preset, 999, 1, 0)).toBe(80)
      expect(computeEffectiveBpm(preset, 999, 3, 0)).toBe(120)
      expect(computeEffectiveBpm(preset, 999, 10, 0)).toBe(120)
    })
  })

  describe('rampTrigger: time', () => {
    it('uses elapsedSeconds instead of elapsedBars', () => {
      const preset = makePreset({
        rampEnabled: true,
        rampMode: 'ceiling',
        rampOffsetBpm: 10,
        rampTrigger: 'time',
        rampInterval: 30,
        rampIncrementBpm: 5,
      })
      expect(computeEffectiveBpm(preset, 100, 999, 0)).toBe(90) // bars ignored
      expect(computeEffectiveBpm(preset, 100, 0, 29)).toBe(90)
      expect(computeEffectiveBpm(preset, 100, 0, 30)).toBe(95)
      expect(computeEffectiveBpm(preset, 100, 0, 60)).toBe(100)
    })
  })
})

describe('MetronomeScheduler', () => {
  it('schedules cells exactly 1 second apart for a 4/4 quarter-note preset at 60 bpm', () => {
    const scheduler = new MetronomeScheduler(makePreset(), 60, 0)
    const due = scheduler.collectDue(4.5)
    expect(due.map((d) => d.time)).toEqual([0, 1, 2, 3, 4])
  })

  it('reports beatIndex per click, cycling 0..cellsPerBar-1 and staying flat within a subdivided pulse (ADR-0069)', () => {
    const preset = makePreset({
      beats: [
        {
          subdivisionCount: 2,
          cells: [
            { sound: 'click', accent: true },
            { sound: 'click', accent: false },
          ],
        },
        { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
      ],
    })
    const scheduler = new MetronomeScheduler(preset, 60, 0)
    const due = scheduler.collectDue(3.5)
    // pulse 0 (2 subdivisions, 0.5s each): both cells report beatIndex 0.
    // pulse 1 (1 cell, 1s): beatIndex 1. Bar repeats at t=2.
    expect(due.map((d) => d.time)).toEqual([0, 0.5, 1, 2, 2.5, 3])
    expect(due.map((d) => d.beatIndex)).toEqual([0, 0, 1, 0, 0, 1])
  })

  it('wraps back to the first pulse after a full bar and increments barsElapsed', () => {
    const preset = makePreset({
      rampEnabled: true,
      rampMode: 'ceiling',
      rampOffsetBpm: 40,
      rampTrigger: 'bars',
      rampInterval: 1,
      rampIncrementBpm: 40,
    })
    // baseBpm 60 => starts at 20 bpm (very slow, 3s/cell) for bar 0, then
    // after 1 full bar (4 cells) climbs to 60 bpm (1s/cell) for bar 1.
    const scheduler = new MetronomeScheduler(preset, 60, 0)
    const due = scheduler.collectDue(50)
    // bar 0: 4 cells at 3s each = 0, 3, 6, 9 -> next bar starts at 12
    expect(due.slice(0, 4).map((d) => d.time)).toEqual([0, 3, 6, 9])
    // bar 1 onward: bpm now 60 (held, since offset climbed past ceiling in one step)
    expect(due[4]!.time).toBe(12)
    expect(due[5]!.time).toBe(13)
  })

  it('exposes the currently-effective bpm on each returned click (ADR-0066)', () => {
    const preset = makePreset({
      rampEnabled: true,
      rampMode: 'ceiling',
      rampOffsetBpm: 40,
      rampTrigger: 'bars',
      rampInterval: 1,
      rampIncrementBpm: 40,
    })
    const scheduler = new MetronomeScheduler(preset, 60, 0)
    const due = scheduler.collectDue(50)
    // bar 0 (4 cells): still at the ramp's starting bpm (20)
    expect(due.slice(0, 4).map((d) => d.bpm)).toEqual([20, 20, 20, 20])
    // bar 1 onward: ramp has climbed to (and holds at) the ceiling, 60
    expect(due[4]!.bpm).toBe(60)
    expect(due[5]!.bpm).toBe(60)
  })

  it('reports a constant bpm equal to baseBpm when no Ramp is enabled', () => {
    const scheduler = new MetronomeScheduler(makePreset({ rampEnabled: false }), 60, 0)
    const due = scheduler.collectDue(3.5)
    expect(due.map((d) => d.bpm)).toEqual([60, 60, 60, 60])
  })

  it('collectDue is incremental — calling it repeatedly with growing `until` never re-returns past clicks', () => {
    const scheduler = new MetronomeScheduler(makePreset(), 60, 0)
    const first = scheduler.collectDue(1.5)
    const second = scheduler.collectDue(3.5)
    expect(first.map((d) => d.time)).toEqual([0, 1])
    expect(second.map((d) => d.time)).toEqual([2, 3])
  })

  it('pause/resume shifts future clicks forward by the paused duration, not skipping any', () => {
    const scheduler = new MetronomeScheduler(makePreset(), 60, 0)
    expect(scheduler.collectDue(1.5).map((d) => d.time)).toEqual([0, 1])

    scheduler.pause(1.5)
    expect(scheduler.isPaused()).toBe(true)
    // no clicks while paused, regardless of how far `until` advances
    expect(scheduler.collectDue(10)).toEqual([])

    scheduler.resume(6.5) // paused for 5 seconds
    expect(scheduler.isPaused()).toBe(false)
    // the click originally due at t=2 is now due at t=2+5=7
    expect(scheduler.collectDue(8.5).map((d) => d.time)).toEqual([7, 8])
  })

  it('excludes paused duration from ramp time-trigger elapsed-time accounting', () => {
    // baseBpm 60, start ramp bpm 30 (2s/click), ceiling 60 (1s/click),
    // triggers at 10s of *actual playing* time — chosen so a long pause
    // can't accidentally cross that threshold if handled correctly.
    const preset = makePreset({
      rampEnabled: true,
      rampMode: 'ceiling',
      rampOffsetBpm: 30,
      rampTrigger: 'time',
      rampInterval: 10,
      rampIncrementBpm: 30,
    })
    const scheduler = new MetronomeScheduler(preset, 60, 0)
    expect(scheduler.collectDue(2.5).map((d) => d.time)).toEqual([0, 2]) // 2 clicks played, 4s of playing time so far

    scheduler.pause(2.5)
    scheduler.resume(102.5) // 100s of wall-clock pause
    // If the pause leaked into the ramp's elapsed-time accounting, playing
    // time would look like >10s here and bpm would already be 60 (1s/click,
    // landing at 105). It doesn't: only ~4s of real playing time has
    // elapsed, so the ramp hasn't triggered yet and the click still lands
    // 2s after the shifted nextClickTime (4 + 100 pause shift = 104).
    const due = scheduler.collectDue(105)
    expect(due.map((d) => d.time)).toEqual([104])
  })

  it('returns no clicks and never hangs for a preset with an empty beats array', () => {
    const scheduler = new MetronomeScheduler(makePreset({ beats: [] }), 60, 0)
    expect(scheduler.collectDue(1000)).toEqual([])
  })
})
