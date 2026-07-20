import { LooperExecutionComponent } from './looper-execution.component'
import type { LooperLoopSegment, LooperPayloadV1 } from '../../domain/looper'

function fakeMediaEl(currentTime = 0) {
  return {
    nativeElement: {
      currentTime,
      playbackRate: 1,
      play: vi.fn(),
      pause: vi.fn(),
      load: vi.fn(),
    },
  }
}

function fakeProgressEvent(clientX: number, trackWidth = 100, trackLeft = 0) {
  const track = {
    getBoundingClientRect: () => ({ left: trackLeft, width: trackWidth }) as DOMRect,
  } as unknown as HTMLElement
  return { clientX, currentTarget: track } as unknown as MouseEvent
}

const SEG_A: LooperLoopSegment = {
  label: 'Intro',
  start: 0,
  end: 10,
  repeatCount: 2,
  playbackRate: 1,
}
const SEG_B: LooperLoopSegment = {
  label: 'Estribillo',
  start: 10,
  end: 20,
  repeatCount: 'infinite',
  playbackRate: 1.5,
}

function payload(segments: LooperLoopSegment[]): LooperPayloadV1 {
  return {
    version: 1,
    mediaSource: {
      origin: 'uploaded',
      mediaKind: 'audio',
      filePath: 'x.mp3',
      url: 'https://x/x.mp3',
    },
    segments,
  }
}

function createComponent(segments: LooperLoopSegment[] = [SEG_A, SEG_B]): LooperExecutionComponent {
  const comp = new LooperExecutionComponent()
  comp.payload = payload(segments) as unknown as Record<string, unknown>
  comp.ngOnInit()
  return comp
}

describe('LooperExecutionComponent (issue #397, ADR-0051)', () => {
  describe('ngOnInit', () => {
    it('selects the first segment and seeds currentTime/rate from it', () => {
      const comp = createComponent()
      expect(comp.selectedIndex()).toBe(0)
      expect(comp.currentTime()).toBe(0)
      expect(comp.playbackRateOverride()).toBe(1)
    })
  })

  describe('onMediaReady/onMediaError/retryLoad', () => {
    it('onMediaReady() sets loadState to ready and seeks to the selected segment start', () => {
      const comp = createComponent()
      const media = fakeMediaEl(999)
      Object.assign(comp, { mediaEl: media })

      comp.onMediaReady()

      expect(comp.loadState()).toBe('ready')
      expect(media.nativeElement.currentTime).toBe(0)
    })

    it('onMediaError() sets loadState to error', () => {
      const comp = createComponent()
      comp.onMediaError()
      expect(comp.loadState()).toBe('error')
    })

    it('retryLoad() resets loadState to loading and reloads the element', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })
      comp.onMediaError()

      comp.retryLoad()

      expect(comp.loadState()).toBe('loading')
      expect(media.nativeElement.load).toHaveBeenCalled()
    })
  })

  describe('checkSegmentBoundary (via onNativeTimeUpdate)', () => {
    it('a fixed-repeat segment loops back to start on each rep until the count completes, then auto-advances', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })

      // Segment A: start=0, end=10, repeatCount=2 — first pass through the end.
      media.nativeElement.currentTime = 10
      comp.onNativeTimeUpdate()
      expect(comp.selectedIndex()).toBe(0)
      expect(comp.repsCompleted()).toBe(1)
      expect(media.nativeElement.currentTime).toBe(0) // looped back to segment start

      // Second pass reaches the repeat count — auto-advances to segment B.
      media.nativeElement.currentTime = 10
      comp.onNativeTimeUpdate()
      expect(comp.selectedIndex()).toBe(1)
      expect(comp.repsCompleted()).toBe(0)
    })

    it('an infinite segment never auto-advances on its own, however many boundaries it crosses', () => {
      const comp = createComponent([SEG_B, SEG_A])
      const media = fakeMediaEl(SEG_B.start)
      Object.assign(comp, { mediaEl: media })

      for (let i = 0; i < 5; i++) {
        media.nativeElement.currentTime = SEG_B.end
        comp.onNativeTimeUpdate()
      }

      expect(comp.selectedIndex()).toBe(0)
      expect(comp.repsCompleted()).toBe(5)
    })

    it('drifting outside the segment bounds (e.g. below start) also counts as reaching the boundary', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })

      media.nativeElement.currentTime = -1
      comp.onNativeTimeUpdate()

      expect(comp.repsCompleted()).toBe(1)
    })

    it('completing the last segment via a boundary crossing wraps back to the first', () => {
      const comp = createComponent([
        { ...SEG_A, repeatCount: 1 },
        { ...SEG_B, repeatCount: 1 },
      ])
      comp.selectSegment(1) // jump straight to the last segment
      const media = fakeMediaEl(SEG_B.start)
      Object.assign(comp, { mediaEl: media })

      media.nativeElement.currentTime = SEG_B.end
      comp.onNativeTimeUpdate()

      expect(comp.selectedIndex()).toBe(0)
    })
  })

  describe('nextSegment / selectSegment', () => {
    it('nextSegment() wraps modulo the segment count', () => {
      const comp = createComponent()
      comp.nextSegment()
      expect(comp.selectedIndex()).toBe(1)
      comp.nextSegment()
      expect(comp.selectedIndex()).toBe(0)
    })

    it('selectSegment() resets reps, restores the segment default rate, and seeks to its start', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })
      comp.repsCompleted.set(3)
      comp.playbackRateOverride.set(2)

      comp.selectSegment(1)

      expect(comp.repsCompleted()).toBe(0)
      expect(comp.playbackRateOverride()).toBe(SEG_B.playbackRate)
      expect(media.nativeElement.currentTime).toBe(SEG_B.start)
      expect(media.nativeElement.playbackRate).toBe(SEG_B.playbackRate)
    })

    it('selectSegment() resumes playback at the new position if it was already playing', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })
      comp.isPlaying.set(true)

      comp.selectSegment(1)

      expect(media.nativeElement.play).toHaveBeenCalled()
    })
  })

  describe('onRateChange', () => {
    it('applies the rate live to the element, session-only (never mutates the segment)', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })

      comp.onRateChange(1.75)

      expect(comp.playbackRateOverride()).toBe(1.75)
      expect(media.nativeElement.playbackRate).toBe(1.75)
      expect(comp.segments[0].playbackRate).toBe(1) // untouched saved default
    })

    it('ignores an undefined value (p-slider onChange can report one mid-drag)', () => {
      const comp = createComponent()
      comp.onRateChange(undefined)
      expect(comp.playbackRateOverride()).toBe(1)
    })
  })

  describe('progress bar scrubbing', () => {
    it('a click maps its X position within the track to a time inside the active segment', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })

      comp.onProgressBarClick(fakeProgressEvent(50, 100)) // 50% across a 0–10s segment

      expect(media.nativeElement.currentTime).toBe(5)
    })

    it('a click does not count as a new repetition', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })

      comp.onProgressBarClick(fakeProgressEvent(50, 100))

      expect(comp.repsCompleted()).toBe(0)
    })

    it('dragging continues seeking on mousemove and stops once mouseup fires', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })

      comp.onProgressBarDragStart(fakeProgressEvent(0, 100))
      expect(media.nativeElement.currentTime).toBe(0)

      window.dispatchEvent(new MouseEvent('mousemove', { clientX: 50 }))
      expect(media.nativeElement.currentTime).toBe(5)

      window.dispatchEvent(new MouseEvent('mouseup'))
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: 100 }))
      expect(media.nativeElement.currentTime).toBe(5) // no longer tracking after mouseup
    })

    it('ngOnDestroy() stops any in-progress drag tracking', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })
      comp.onProgressBarDragStart(fakeProgressEvent(0, 100))

      comp.ngOnDestroy()
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: 100 }))

      expect(media.nativeElement.currentTime).toBe(0)
    })
  })

  describe('start/finish/pause/resume/isPaused', () => {
    it('start() and resume() play the native element', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })

      comp.start()
      comp.resume()

      expect(media.nativeElement.play).toHaveBeenCalledTimes(2)
    })

    it('pause() pauses the native element', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })

      comp.pause()

      expect(media.nativeElement.pause).toHaveBeenCalled()
    })

    it('finish() pauses and emits completed(null) — success criterion is always manual', () => {
      const comp = createComponent()
      const media = fakeMediaEl(0)
      Object.assign(comp, { mediaEl: media })
      const emitted: (boolean | null)[] = []
      comp.completed.subscribe((v) => emitted.push(v))

      comp.finish()

      expect(media.nativeElement.pause).toHaveBeenCalled()
      expect(emitted).toEqual([null])
    })

    it('isPaused() reflects the inverse of isPlaying()', () => {
      const comp = createComponent()
      expect(comp.isPaused()).toBe(true)
      comp.isPlaying.set(true)
      expect(comp.isPaused()).toBe(false)
    })

    it('methods are safe no-ops without a mounted media element (e.g. youtube origin, #398)', () => {
      const comp = new LooperExecutionComponent()
      comp.payload = {
        version: 1,
        mediaSource: { origin: 'youtube', mediaKind: 'video', url: 'https://youtu.be/abc123' },
        segments: [SEG_A],
      }
      comp.ngOnInit()

      expect(() => {
        comp.start()
        comp.pause()
        comp.resume()
        comp.finish()
      }).not.toThrow()
    })
  })

  describe('formatTime / filenameFrom', () => {
    it('formatTime() renders mm:ss', () => {
      const comp = createComponent()
      expect(comp.formatTime(65)).toBe('1:05')
      expect(comp.formatTime(9)).toBe('0:09')
    })

    it('filenameFrom() extracts the last path segment of a well-formed URL', () => {
      const comp = createComponent()
      expect(comp.filenameFrom('https://host/uploads/riff.mp3')).toBe('riff.mp3')
    })

    it('filenameFrom() falls back to the raw input when the URL has no path segment', () => {
      const comp = createComponent()
      expect(comp.filenameFrom('https://host')).toBe('https://host')
    })
  })
})
