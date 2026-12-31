import { Component, Input, OnInit, computed, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Skeleton } from 'primeng/skeleton'
import {
  ProgressionBarsComponent,
  type ProgressionPattern,
} from '../shared/progression-bars.component'
import { ChordDiagramComponent } from '../library/chord-diagram.component'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import {
  barsPerCycle,
  pulsesPerBar,
  type TimelineChord,
} from '../../domain/chord-progression-exercise'
import type { ChordFingeringData } from '../../domain/chord-fingering'
import { harmonyOf, timelineOf, type ViewChordEntry } from '../shared/chord-progression-view'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import { MODE_OPTIONS } from './forms/degree-resolver.utils'

/**
 * Static screen renderer for a `chord_progression` exercise (exercise detail).
 * Shows the transposable degree progression (Roman numeral + quality) + the
 * strumming pattern. Abstract by design — no concrete key here (that is the
 * execution's job). See specs/ui/chord-progression-screen-renderer.spec.md.
 */
@Component({
  selector: 'app-chord-progression-screen-renderer',
  standalone: true,
  imports: [TranslatePipe, Skeleton, ProgressionBarsComponent, ChordDiagramComponent],
  styles: [
    `
      .renderer {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .renderer-grid {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .renderer-row {
        display: flex;
        align-items: baseline;
        gap: 8px;
        font-size: 0.85rem;
      }
      .renderer-label {
        color: var(--text-color-secondary);
        text-transform: uppercase;
        font-size: 0.72rem;
        letter-spacing: 0.04em;
        min-width: 110px;
        flex-shrink: 0;
      }
      .renderer-value {
        color: var(--text-color);
      }
      .progression-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .degree-chip {
        background: var(--primary-pale, #164e63);
        color: var(--primary-color, #22d3ee);
        border-radius: 4px;
        padding: 1px 8px;
        font-size: 0.82rem;
        font-weight: 600;
        font-family: var(--font-mono);
      }
      .fingerings {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
      }
      .fingering {
        width: 96px;
        text-align: center;
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        overflow-wrap: anywhere;
      }
      .strumming-section {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
    `,
  ],
  template: `
    <div class="renderer">
      <div class="renderer-grid">
        @if (harmony === 'degrees') {
          <div class="renderer-row">
            <span class="renderer-label">{{ 'exercise.chord_progression.mode' | translate }}</span>
            <span class="renderer-value">{{ modeLabel }}</span>
          </div>
        }
        <div class="renderer-row">
          <span class="renderer-label">{{
            (harmony === 'chords'
              ? 'exercise.chord_progression.chords'
              : 'exercise.chord_progression.degrees'
            ) | translate
          }}</span>
          <div class="progression-chips">
            @for (c of timeline(); track $index) {
              <span class="degree-chip">{{ c.label }} · {{ c.beats }}</span>
            }
          </div>
        </div>
      </div>

      @if (fingerings().length > 0) {
        <div class="fingerings">
          @for (f of fingerings(); track f.id) {
            <div class="fingering">
              <app-chord-diagram [fingeringData]="f.fingeringData" />
              {{ f.name }} · {{ f.label }}
            </div>
          }
        </div>
      }

      @if (strummingLoading()) {
        <p-skeleton width="100%" height="60px" />
      } @else {
        <div class="strumming-section">
          @if (strummingPattern(); as sp) {
            <span class="renderer-label"
              >{{ 'exercise.chord_progression.strumming_pattern' | translate }}: {{ sp.name }}</span
            >
          }
          <app-progression-bars
            [chords]="timeline()"
            [pattern]="strummingPattern()"
            [barCount]="barCount()"
            [dimNextCycle]="true"
          />
        </div>
      }
    </div>
  `,
})
export class ChordProgressionScreenRendererComponent implements OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>

  private readonly strummingSvc = inject(StrummingPatternService)
  private readonly chordSvc = inject(ChordService)
  private readonly fingeringSvc = inject(ChordFingeringService)

  readonly strummingPattern = signal<ProgressionPattern | null>(null)
  readonly strummingLoading = signal(false)
  readonly timeline = signal<TimelineChord[]>([])
  readonly fingerings = signal<
    { id: string; name: string; label: string; fingeringData: ChordFingeringData }[]
  >([])
  readonly barCount = computed(() =>
    barsPerCycle(this.timeline(), pulsesPerBar(this.strummingPattern()?.timeSignature ?? '4/4')),
  )

  get harmony() {
    return harmonyOf(this.payload)
  }

  get mode(): string {
    return (this.payload['mode'] as string) ?? 'major'
  }

  get modeLabel(): string {
    return MODE_OPTIONS.find((m) => m.value === this.mode)?.label ?? this.mode
  }

  async ngOnInit(): Promise<void> {
    this.timeline.set(timelineOf(this.payload, null))
    await Promise.all([this.loadPattern(), this.loadChords()])
  }

  private async loadPattern(): Promise<void> {
    const ref = this.payload['strummingPatternRef'] as string | null
    if (!ref) return
    this.strummingLoading.set(true)
    try {
      this.strummingPattern.set(await this.strummingSvc.getById(ref))
    } catch {
      this.strummingPattern.set(null)
    } finally {
      this.strummingLoading.set(false)
    }
  }

  /** A live payload only holds ids: names and fingerings come from the library. */
  private async loadChords(): Promise<void> {
    if (this.harmony !== 'chords') return
    const entries = (this.payload['chords'] ?? []) as ViewChordEntry[]
    try {
      const library = await this.chordSvc.search('')
      const names = new Map(library.map((c) => [c.id, c.name]))
      const named = entries.map((e) => ({ ...e, name: e.name ?? names.get(e.chordId) }))
      this.timeline.set(timelineOf(this.payload, null, named))

      const chosen = new Map(
        named.filter((e) => e.fingeringId).map((e) => [e.fingeringId!, e] as const),
      )
      const loaded = await Promise.all(
        [...chosen].map(async ([id, entry]) => {
          const all = await this.fingeringSvc.getAll(entry.chordId)
          const found = all.find((f) => f.id === id)
          return found && { ...found, name: entry.name ?? '?' }
        }),
      )
      this.fingerings.set(loaded.filter((f) => f !== undefined))
    } catch {
      /* the chips keep "?" for what could not be loaded */
    }
  }
}
