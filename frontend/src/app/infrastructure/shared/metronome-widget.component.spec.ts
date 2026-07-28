import { vi, type Mock } from 'vitest'
import { EnvironmentInjector, runInInjectionContext, type SimpleChanges } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Subject } from 'rxjs'
import { MetronomeWidgetComponent } from './metronome-widget.component'
import { MetronomeClickEngine, type MetronomeBeatEvent } from './metronome-click-engine.service'
import { UserSettingsService } from '../../application/user-settings.service'
import type { MetronomePreset } from '../../domain/metronome-preset'
import type { UserSettings } from '../../domain/user-settings'

const PRESET: MetronomePreset = {
  id: 'mp-1',
  name: 'Click básico',
  mode: 'basic',
  timeSignature: '4/4',
  beats: [{ subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] }],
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
}

const SETTINGS: UserSettings = {
  id: 'settings-1',
  level: 'beginner',
  weeklyGoalCount: 3,
  defaultBpmProgressionStep: 5,
  weakPointExecutionCount: 5,
  masteryThreshold: 0.85,
  importBackupRetention: 5,
  defaultOptimalTemplateId: null,
  keybindings: null,
  guitarProDisplay: null,
  defaultMetronomePresetId: 'mp-1',
  metronomeVolume: 55,
  metronomeMuted: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

function makeSimpleChange(previous: unknown, current: unknown, firstChange: boolean) {
  return {
    previousValue: previous,
    currentValue: current,
    firstChange,
    isFirstChange: () => firstChange,
  }
}

describe('MetronomeWidgetComponent', () => {
  let mockEngine: {
    beat$: Subject<MetronomeBeatEvent>
    start: Mock
    stop: Mock
    pause: Mock
    resume: Mock
    setMuted: Mock
    setVolume: Mock
  }
  let mockUserSettingsSvc: {
    get: Mock<() => Promise<UserSettings>>
    updateMetronomeMuted: Mock<() => Promise<UserSettings>>
    updateMetronomeVolume: Mock<() => Promise<UserSettings>>
  }

  function setup(): MetronomeWidgetComponent {
    TestBed.configureTestingModule({
      providers: [
        { provide: MetronomeClickEngine, useValue: mockEngine },
        { provide: UserSettingsService, useValue: mockUserSettingsSvc },
      ],
    })
    const env = TestBed.inject(EnvironmentInjector)
    const comp = runInInjectionContext(env, () => new MetronomeWidgetComponent())
    comp.preset = PRESET
    comp.bpm = 100
    return comp
  }

  beforeEach(() => {
    mockEngine = {
      beat$: new Subject<MetronomeBeatEvent>(),
      start: vi.fn(),
      stop: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
    }
    mockUserSettingsSvc = {
      get: vi.fn<() => Promise<UserSettings>>().mockResolvedValue(SETTINGS),
      updateMetronomeMuted: vi.fn<() => Promise<UserSettings>>().mockResolvedValue(SETTINGS),
      updateMetronomeVolume: vi.fn<() => Promise<UserSettings>>().mockResolvedValue(SETTINGS),
    }
  })

  describe('ngOnInit', () => {
    it('seeds muted/volume from UserSettings and pushes them into the engine', async () => {
      const comp = setup()
      await comp.ngOnInit()

      expect(comp.muted()).toBe(true)
      expect(comp.volume()).toBe(55)
      expect(mockEngine.setMuted).toHaveBeenCalledWith(true)
      expect(mockEngine.setVolume).toHaveBeenCalledWith(55)
    })

    it('falls back to unmuted/70 when settings predate the metronome fields', async () => {
      mockUserSettingsSvc.get.mockResolvedValue({
        ...SETTINGS,
        metronomeMuted: undefined as unknown as boolean,
        metronomeVolume: undefined as unknown as number,
      })
      const comp = setup()
      await comp.ngOnInit()

      expect(comp.muted()).toBe(false)
      expect(comp.volume()).toBe(70)
    })

    it('keeps the default state when the settings fetch fails', async () => {
      mockUserSettingsSvc.get.mockRejectedValue(new Error('network'))
      const comp = setup()
      await comp.ngOnInit()

      expect(comp.muted()).toBe(false)
      expect(comp.volume()).toBe(70)
    })

    it('does not start the engine when the widget mounts while not yet started', async () => {
      const comp = setup()
      comp.started = false
      await comp.ngOnInit()

      expect(mockEngine.start).not.toHaveBeenCalled()
    })

    it('starts the engine when it mounts already started — the compact <-> normal swap on Maximizar destroys and recreates this component mid-exercise, and ngOnChanges ignores firstChange', async () => {
      const comp = setup()
      comp.started = true
      await comp.ngOnInit()

      expect(mockEngine.start).toHaveBeenCalledWith(PRESET, 100)
      expect(mockEngine.pause).not.toHaveBeenCalled()
    })

    it('also pauses the freshly-started engine when it mounts already started AND paused', async () => {
      const comp = setup()
      comp.started = true
      comp.paused = true
      await comp.ngOnInit()

      expect(mockEngine.start).toHaveBeenCalledWith(PRESET, 100)
      expect(mockEngine.pause).toHaveBeenCalledOnce()
    })
  })

  describe('ngOnChanges — started/paused lifecycle', () => {
    it('starts the engine when started flips false -> true', () => {
      const comp = setup()
      comp.ngOnChanges({
        started: makeSimpleChange(false, true, false),
      } as unknown as SimpleChanges)

      expect(mockEngine.start).toHaveBeenCalledWith(PRESET, 100)
    })

    it('stops the engine when started flips true -> false', () => {
      const comp = setup()
      comp.ngOnChanges({
        started: makeSimpleChange(true, false, false),
      } as unknown as SimpleChanges)

      expect(mockEngine.stop).toHaveBeenCalledOnce()
    })

    it('does not call the engine on the first change (initial input binding)', () => {
      const comp = setup()
      comp.ngOnChanges({
        started: makeSimpleChange(undefined, false, true),
      } as unknown as SimpleChanges)

      expect(mockEngine.start).not.toHaveBeenCalled()
      expect(mockEngine.stop).not.toHaveBeenCalled()
    })

    it('pauses the engine when paused flips to true, and resumes when it flips back', () => {
      const comp = setup()
      comp.ngOnChanges({ paused: makeSimpleChange(false, true, false) } as unknown as SimpleChanges)
      expect(mockEngine.pause).toHaveBeenCalledOnce()

      comp.ngOnChanges({ paused: makeSimpleChange(true, false, false) } as unknown as SimpleChanges)
      expect(mockEngine.resume).toHaveBeenCalledOnce()
    })
  })

  describe('beat$ subscription', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it('pulses for 100ms after each beat$ emission', () => {
      const comp = setup()
      expect(comp.pulsing()).toBe(false)

      mockEngine.beat$.next({ accent: true, bpm: 100 })
      expect(comp.pulsing()).toBe(true)

      vi.advanceTimersByTime(99)
      expect(comp.pulsing()).toBe(true)

      vi.advanceTimersByTime(1)
      expect(comp.pulsing()).toBe(false)
    })

    it('a new beat before the previous pulse finished resets the 100ms window', () => {
      const comp = setup()
      mockEngine.beat$.next({ accent: false, bpm: 100 })
      vi.advanceTimersByTime(60)
      mockEngine.beat$.next({ accent: false, bpm: 100 })
      vi.advanceTimersByTime(60)
      // 120ms since the first beat, but only 60ms since the second — still pulsing
      expect(comp.pulsing()).toBe(true)

      vi.advanceTimersByTime(40)
      expect(comp.pulsing()).toBe(false)
    })
  })

  describe('currentBpm (ADR-0066)', () => {
    it('starts at 0 before any bpm Input change has been processed by ngOnChanges', () => {
      const comp = setup()
      expect(comp.currentBpm()).toBe(0)
    })

    it('ngOnChanges sets currentBpm from the bpm Input, even on the very first change', () => {
      const comp = setup()
      comp.ngOnChanges({
        bpm: makeSimpleChange(undefined, 100, true),
      } as unknown as SimpleChanges)

      expect(comp.currentBpm()).toBe(100)
    })

    it('a beat$ emission updates currentBpm to the effective bpm carried on the event', () => {
      const comp = setup()
      comp.ngOnChanges({ bpm: makeSimpleChange(undefined, 100, true) } as unknown as SimpleChanges)

      mockEngine.beat$.next({ accent: true, bpm: 100 })
      expect(comp.currentBpm()).toBe(100)

      // A Ramp has climbed past the base bpm by the time of a later click.
      mockEngine.beat$.next({ accent: false, bpm: 140 })
      expect(comp.currentBpm()).toBe(140)
    })

    it('a later bpm Input change resets currentBpm, even after a Ramp had raised it — the widget is reused across PlannedExercises', () => {
      const comp = setup()
      comp.ngOnChanges({ bpm: makeSimpleChange(undefined, 100, true) } as unknown as SimpleChanges)
      mockEngine.beat$.next({ accent: true, bpm: 140 }) // Ramp elevated it for the previous exercise
      expect(comp.currentBpm()).toBe(140)

      // Shell moves to the next PlannedExercise — same component instance, new bpm Input.
      comp.ngOnChanges({
        bpm: makeSimpleChange(100, 80, false),
      } as unknown as SimpleChanges)
      expect(comp.currentBpm()).toBe(80)
    })
  })

  describe('mute/volume interactions', () => {
    it('onMutedChange updates the signal, the engine, and persists via updateMetronomeMuted', async () => {
      const comp = setup()
      comp.onMutedChange(true)

      expect(comp.muted()).toBe(true)
      expect(mockEngine.setMuted).toHaveBeenCalledWith(true)
      expect(mockUserSettingsSvc.updateMetronomeMuted).toHaveBeenCalledWith(true)
    })

    it('onMuteRowClick toggles when the click is outside the switch itself', () => {
      const comp = setup()
      const event = { target: document.createElement('span') } as unknown as MouseEvent
      comp.onMuteRowClick(event)
      expect(comp.muted()).toBe(true)
    })

    it('onMuteRowClick does nothing when the click landed on the switch (avoids double-toggle)', () => {
      const comp = setup()
      const switchEl = document.createElement('p-toggleswitch')
      const inner = document.createElement('span')
      switchEl.appendChild(inner)
      comp.onMuteRowClick({ target: inner } as unknown as MouseEvent)
      expect(comp.muted()).toBe(false)
    })

    it('onVolumeInput updates the signal and the engine live, without persisting', () => {
      const comp = setup()
      comp.onVolumeInput(40)

      expect(comp.volume()).toBe(40)
      expect(mockEngine.setVolume).toHaveBeenCalledWith(40)
      expect(mockUserSettingsSvc.updateMetronomeVolume).not.toHaveBeenCalled()
    })

    it('onVolumeCommit persists the current volume once', () => {
      const comp = setup()
      comp.onVolumeInput(40)
      comp.onVolumeCommit({} as never)

      expect(mockUserSettingsSvc.updateMetronomeVolume).toHaveBeenCalledWith(40)
    })
  })

  describe('volumeIcon', () => {
    it('shows the muted icon when muted, regardless of volume', () => {
      const comp = setup()
      comp.onMutedChange(true)
      comp.onVolumeInput(90)
      expect(comp.volumeIcon()).toBe('pi pi-volume-off')
    })

    it('shows the low-volume icon below 50, and the full icon at/above 50', () => {
      const comp = setup()
      comp.onVolumeInput(30)
      expect(comp.volumeIcon()).toBe('pi pi-volume-down')

      comp.onVolumeInput(50)
      expect(comp.volumeIcon()).toBe('pi pi-volume-up')
    })
  })

  describe('ngOnDestroy', () => {
    it('stops the engine', () => {
      const comp = setup()
      comp.ngOnDestroy()
      expect(mockEngine.stop).toHaveBeenCalledOnce()
    })
  })
})
