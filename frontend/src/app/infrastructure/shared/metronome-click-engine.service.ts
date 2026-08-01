import { Injectable, OnDestroy } from '@angular/core'
import { Subject } from 'rxjs'
import type { CellSound, MetronomePreset } from '../../domain/metronome-preset'
import { MetronomeScheduler } from './metronome-scheduler'

export interface MetronomeBeatEvent {
  readonly accent: boolean
  /** The currently-effective BPM for this click (ADR-0066) — the base BPM
   *  passed to `start()` when the preset has no Ramp (ADR-0064), or the
   *  Ramp-computed value once one is active. */
  readonly bpm: number
  /** 0-based index into `preset.beats[]` of the pulse this click belongs to
   *  (ADR-0069) — stable across every subdivision click within the same
   *  pulse, only advances on that pulse's first cell. */
  readonly beatIndex: number
}

/** How far ahead of `AudioContext.currentTime` a scheduling pass looks —
 *  ADR-0063's lookahead window. Any click due before this horizon gets
 *  scheduled on the audio clock, immune to main-thread jank from then on. */
const LOOKAHEAD_SECONDS = 0.1

/**
 * Web Audio lookahead-scheduling metronome (ADR-0063) — no external audio
 * library, no audio files. The actual "when" math lives in
 * `MetronomeScheduler` (pure, unit-tested independently); this class is the
 * thin Angular wrapper gluing it to a real `AudioContext` and a Web Worker
 * (`metronome-click.worker.ts`) whose only job is keeping the ~25ms
 * scheduling-pass loop on schedule even when the main thread is busy —
 * workers can't touch `AudioContext` directly, so each of its "tick"
 * messages triggers one scheduling pass back here.
 *
 * `createAudioContext`/`createWorker` are `protected` purely so tests can
 * substitute fakes — jsdom has neither a real `AudioContext` nor a working
 * `Worker`, and real-time audio precision isn't something CI can assert
 * directly anyway (see `metronome-scheduler.spec.ts` for the math coverage).
 */
@Injectable({ providedIn: 'root' })
export class MetronomeClickEngine implements OnDestroy {
  private audioContext: AudioContext | null = null
  private worker: Worker | null = null
  private scheduler: MetronomeScheduler | null = null
  private masterGain: GainNode | null = null
  private muted = false
  private volumeLevel = 70

  private readonly beatSubject = new Subject<MetronomeBeatEvent>()
  readonly beat$ = this.beatSubject.asObservable()

  start(preset: MetronomePreset, bpm: number): void {
    this.stop()
    const ctx = this.ensureAudioContext()
    // Browsers create an AudioContext 'suspended' unless it's created (and
    // resumed) inside a synchronous user-gesture callback — the Pre-Start
    // Countdown and Quick Practice's auto-start both call start() from a
    // timer/effect instead, well outside that window. Left unresumed, every
    // node below still schedules and reports success, but produces no
    // audible output at all — a silent failure with no error to catch.
    if (ctx.state === 'suspended') void ctx.resume()
    this.masterGain = ctx.createGain()
    this.masterGain.gain.value = this.gainValue()
    this.masterGain.connect(ctx.destination)
    this.scheduler = new MetronomeScheduler(preset, bpm, ctx.currentTime)
    this.startWorker()
  }

  stop(): void {
    this.stopWorker()
    this.scheduler = null
    this.masterGain?.disconnect()
    this.masterGain = null
  }

  pause(): void {
    if (!this.scheduler || !this.audioContext) return
    this.scheduler.pause(this.audioContext.currentTime)
  }

  resume(): void {
    if (!this.scheduler || !this.audioContext) return
    this.scheduler.resume(this.audioContext.currentTime)
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.applyGain()
  }

  setVolume(volume: number): void {
    this.volumeLevel = volume
    this.applyGain()
  }

  private applyGain(): void {
    if (this.masterGain) this.masterGain.gain.value = this.gainValue()
  }

  private gainValue(): number {
    return this.muted ? 0 : this.volumeLevel / 100
  }

  private ensureAudioContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = this.createAudioContext()
    }
    return this.audioContext
  }

  protected createAudioContext(): AudioContext {
    return new AudioContext()
  }

  protected createWorker(): Worker {
    return new Worker(new URL('./metronome-click.worker', import.meta.url), { type: 'module' })
  }

  private startWorker(): void {
    if (this.worker) return
    this.worker = this.createWorker()
    this.worker.onmessage = (event: MessageEvent<{ type: string }>) => {
      if (event.data.type === 'tick') this.onTick()
    }
    this.worker.postMessage({ type: 'start' })
  }

  private stopWorker(): void {
    if (this.worker) {
      this.worker.postMessage({ type: 'stop' })
      this.worker.terminate()
      this.worker = null
    }
  }

  private onTick(): void {
    if (!this.scheduler || !this.audioContext) return
    const due = this.scheduler.collectDue(this.audioContext.currentTime + LOOKAHEAD_SECONDS)
    for (const { cell, time, bpm, beatIndex } of due) {
      this.scheduleClick(cell.sound, cell.accent, time, bpm, beatIndex)
    }
  }

  private scheduleClick(
    sound: CellSound,
    accent: boolean,
    time: number,
    bpm: number,
    beatIndex: number,
  ): void {
    if (sound === 'silent' || !this.audioContext) return
    this.synthesize(sound, accent, time)
    // Visual pulse mirrors audio timing but stays on the JS-timer clock (a
    // few ms of jitter here is harmless — only the actual sound needs
    // audio-clock precision). Never fires for a configured rest.
    const delayMs = Math.max(0, (time - this.audioContext.currentTime) * 1000)
    setTimeout(() => this.beatSubject.next({ accent, bpm, beatIndex }), delayMs)
  }

  private synthesize(sound: CellSound, accent: boolean, time: number): void {
    const ctx = this.audioContext
    const master = this.masterGain
    if (!ctx || !master) return
    switch (sound) {
      case 'click':
        this.synthesizeClick(ctx, master, accent, time)
        break
      case 'beep':
        this.synthesizeBeep(ctx, master, accent, time)
        break
      case 'wood':
        this.synthesizeWood(ctx, master, accent, time)
        break
      case 'cowbell':
        this.synthesizeCowbell(ctx, master, accent, time)
        break
    }
  }

  /** A short, sharp tick — a triangle oscillator with a very fast decay. */
  private synthesizeClick(
    ctx: AudioContext,
    master: GainNode,
    accent: boolean,
    time: number,
  ): void {
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(accent ? 1500 : 1000, time)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(accent ? 1 : 0.7, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04)

    osc.connect(gain)
    gain.connect(master)
    osc.start(time)
    osc.stop(time + 0.05)
  }

  /** A rounder, sustained tone — sine oscillator, slower decay than click. */
  private synthesizeBeep(ctx: AudioContext, master: GainNode, accent: boolean, time: number): void {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(accent ? 1200 : 800, time)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(accent ? 0.9 : 0.6, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15)

    osc.connect(gain)
    gain.connect(master)
    osc.start(time)
    osc.stop(time + 0.16)
  }

  /** A dry knock — filtered white noise burst, very fast decay. */
  private synthesizeWood(ctx: AudioContext, master: GainNode, accent: boolean, time: number): void {
    const bufferSeconds = 0.05
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * bufferSeconds), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(accent ? 1400 : 1000, time)
    filter.Q.setValueAtTime(4, time)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(accent ? 1 : 0.7, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03)

    source.connect(filter)
    filter.connect(gain)
    gain.connect(master)
    source.start(time)
    source.stop(time + bufferSeconds)
  }

  /** Classic synthesized cowbell — two square oscillators at a fixed ratio,
   *  filtered, with a moderate metallic decay. */
  private synthesizeCowbell(
    ctx: AudioContext,
    master: GainNode,
    accent: boolean,
    time: number,
  ): void {
    const baseFreq = accent ? 587 : 540
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(accent ? 900 : 800, time)
    filter.Q.setValueAtTime(2, time)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(accent ? 0.8 : 0.55, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25)

    filter.connect(gain)
    gain.connect(master)

    for (const ratio of [1, 1.48]) {
      const osc = ctx.createOscillator()
      osc.type = 'square'
      osc.frequency.setValueAtTime(baseFreq * ratio, time)
      osc.connect(filter)
      osc.start(time)
      osc.stop(time + 0.26)
    }
  }

  ngOnDestroy(): void {
    this.stop()
    void this.audioContext?.close()
    this.audioContext = null
  }
}
