import { Component, Input, OnInit, computed, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Skeleton } from 'primeng/skeleton'
import { ChordDiagramComponent } from '../library/chord-diagram.component'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import type { ChordFingeringData } from '../../domain/chord-fingering'

interface ChordRef {
  chordId: string
  fingeringId: string | null
}

interface DisplayCard {
  chordId: string
  name: string
  fingeringData: ChordFingeringData | null
}

/**
 * Static screen renderer for a `chord_changes` exercise (exercise detail).
 * Shows the generation config and the concrete chords it practises — the ordered
 * change sequence when fixed, the chord pool when random — with a fretboard
 * diagram when a fingering is pinned. See
 * specs/ui/chord-changes-screen-renderer.spec.md.
 */
@Component({
  selector: 'app-chord-changes-screen-renderer',
  standalone: true,
  imports: [TranslatePipe, Skeleton, ChordDiagramComponent],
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
      .renderer-label,
      .strip-label {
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
      .chord-strip {
        display: flex;
        gap: 10px;
        overflow-x: auto;
        padding-bottom: 4px;
      }
      .chord-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        min-width: 60px;
        padding: 6px 10px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: var(--surface-ground);
      }
      .chord-card__name {
        font-weight: 600;
        font-family: var(--font-mono);
        color: var(--primary-color);
        font-size: 0.9rem;
      }
      .chord-card__diagram {
        width: 90px;
      }
    `,
  ],
  template: `
    <div class="renderer">
      <div class="renderer-grid">
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.strumming.generation_mode' | translate }}</span>
          <span class="renderer-value">{{
            'exercise.generation.' + generationMode | translate
          }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{
            'exercise.chord_changes.sequence_type' | translate
          }}</span>
          <span class="renderer-value">{{
            (sequenceType === 'sequential'
              ? 'exercise.chord_changes.sequential'
              : 'exercise.chord_changes.random_order'
            ) | translate
          }}</span>
        </div>
        @if (generationMode === 'random' && sequenceLength) {
          <div class="renderer-row">
            <span class="renderer-label">{{
              'exercise.chord_changes.sequence_length' | translate
            }}</span>
            <span class="renderer-value">{{ sequenceLength }}</span>
          </div>
        }
      </div>

      <span class="strip-label">{{
        (generationMode === 'fixed' && sequence.length > 0
          ? 'exercise.chord_changes.sequence'
          : 'exercise.chord_changes.chords'
        ) | translate
      }}</span>

      @if (loading()) {
        <p-skeleton width="100%" height="90px" />
      } @else {
        <div class="chord-strip">
          @for (card of cards(); track $index) {
            <div class="chord-card">
              <span class="chord-card__name">{{ card.name }}</span>
              @if (card.fingeringData) {
                <div class="chord-card__diagram">
                  <app-chord-diagram [fingeringData]="card.fingeringData" />
                </div>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ChordChangesScreenRendererComponent implements OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>

  private readonly chordService = inject(ChordService)
  private readonly fingeringService = inject(ChordFingeringService)

  readonly loading = signal(true)
  private readonly chordNames = signal<Map<string, string>>(new Map())
  private readonly fingeringData = signal<Map<string, ChordFingeringData>>(new Map())
  private poolFingeringByChord = new Map<string, string | null>()

  get generationMode(): 'fixed' | 'random' {
    return (this.payload['generationMode'] as 'fixed' | 'random') ?? 'random'
  }

  get sequenceType(): 'sequential' | 'random' {
    return (this.payload['sequenceType'] as 'sequential' | 'random') ?? 'sequential'
  }

  get pool(): ChordRef[] {
    return (this.payload['chords'] as ChordRef[]) ?? []
  }

  get sequence(): string[] {
    return (this.payload['sequence'] as string[]) ?? []
  }

  get sequenceLength(): number | null {
    return (
      (this.payload['randomConstraints'] as { sequenceLength?: number })?.sequenceLength ?? null
    )
  }

  readonly cards = computed<DisplayCard[]>(() => {
    const useSequence = this.generationMode === 'fixed' && this.sequence.length > 0
    const refs: ChordRef[] = useSequence
      ? this.sequence.map((chordId) => ({
          chordId,
          fingeringId: this.poolFingeringByChord.get(chordId) ?? null,
        }))
      : this.pool
    const names = this.chordNames()
    const fingerings = this.fingeringData()
    return refs.map((ref) => ({
      chordId: ref.chordId,
      name: names.get(ref.chordId) ?? ref.chordId,
      fingeringData: ref.fingeringId ? (fingerings.get(ref.fingeringId) ?? null) : null,
    }))
  })

  async ngOnInit(): Promise<void> {
    this.poolFingeringByChord = new Map(this.pool.map((r) => [r.chordId, r.fingeringId]))
    try {
      const all = await this.chordService.search('')
      this.chordNames.set(new Map(all.map((c) => [c.id, c.name])))

      const distinctWithFingering = [
        ...new Set(this.pool.filter((r) => r.fingeringId).map((r) => r.chordId)),
      ]
      const fmap = new Map<string, ChordFingeringData>()
      await Promise.all(
        distinctWithFingering.map(async (chordId) => {
          const fingerings = await this.fingeringService.getAll(chordId)
          for (const f of fingerings) fmap.set(f.id, f.fingeringData)
        }),
      )
      this.fingeringData.set(fmap)
    } catch {
      // Names/fingerings degrade to raw chordId / name-only — no toast in the
      // detail context, matching the sibling renderers.
    } finally {
      this.loading.set(false)
    }
  }
}
