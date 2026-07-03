import { Component, Input, OnInit, inject, signal } from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Skeleton } from 'primeng/skeleton'
import { StrummingPatternDiagramComponent } from '../shared/strumming-pattern-diagram.component'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'
import { toRoman, qualitySuffix, MODE_OPTIONS } from './forms/degree-resolver.utils'

/**
 * Static screen renderer for a `chord_progression` exercise (exercise detail).
 * Shows the transposable degree progression (Roman numeral + quality) + the
 * strumming pattern. Abstract by design — no concrete key here (that is the
 * execution's job). See specs/ui/chord-progression-screen-renderer.spec.md.
 */
@Component({
  selector: 'app-chord-progression-screen-renderer',
  standalone: true,
  imports: [TranslatePipe, Skeleton, StrummingPatternDiagramComponent],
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
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.chord_progression.mode' | translate }}</span>
          <span class="renderer-value">{{ modeLabel }}</span>
        </div>
        <div class="renderer-row">
          <span class="renderer-label">{{ 'exercise.chord_progression.degrees' | translate }}</span>
          <div class="progression-chips">
            @for (d of degrees; track $index) {
              <span class="degree-chip">{{ toRoman(d.degree) + qualitySuffix(d.quality) }}</span>
            }
          </div>
        </div>
      </div>

      @if (strummingLoading()) {
        <p-skeleton width="100%" height="60px" />
      } @else if (strummingPattern(); as sp) {
        <div class="strumming-section">
          <span class="renderer-label"
            >{{ 'exercise.chord_progression.strumming_pattern' | translate }}: {{ sp.name }}</span
          >
          <app-strumming-pattern-diagram [pattern]="sp" />
        </div>
      }
    </div>
  `,
})
export class ChordProgressionScreenRendererComponent implements OnInit {
  @Input({ required: true }) payload!: Record<string, unknown>

  private readonly strummingSvc = inject(StrummingPatternService)

  readonly strummingPattern = signal<StrummingPattern | null>(null)
  readonly strummingLoading = signal(false)

  readonly toRoman = toRoman
  readonly qualitySuffix = qualitySuffix

  get mode(): string {
    return (this.payload['mode'] as string) ?? 'major'
  }

  get modeLabel(): string {
    return MODE_OPTIONS.find((m) => m.value === this.mode)?.label ?? this.mode
  }

  get degrees(): { degree: number; quality: string }[] {
    return (this.payload['degrees'] as { degree: number; quality: string }[]) ?? []
  }

  get strummingRef(): string | null {
    return (this.payload['strummingPatternRef'] as string) ?? null
  }

  async ngOnInit(): Promise<void> {
    const ref = this.strummingRef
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
}
