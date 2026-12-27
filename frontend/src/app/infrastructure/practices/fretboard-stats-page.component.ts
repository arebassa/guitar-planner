import { Component, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Card } from 'primeng/card'
import { Message } from 'primeng/message'
import { Select } from 'primeng/select'
import { FretboardStatsService } from '../../application/fretboard-stats.service'
import type {
  AnswerSummary,
  FretboardStats,
  FretboardStatsFilters,
  PositionStats,
  QuestionResults,
} from '../../domain/fretboard-stats'
import { positionKey, type FretPosition } from '../../domain/fretboard-zone'
import { FretboardPickerComponent, type HeatCell } from '../shared/fretboard-picker.component'

type Metric = 'accuracy' | 'speed' | 'coverage' | 'errors' | 'recency'
const METRICS: Metric[] = ['accuracy', 'speed', 'coverage', 'errors', 'recency']
const MODES = ['recognition', 'location', 'locate_all']

/** What has been answered on the neck, position by position (ADR-0083). */
@Component({
  selector: 'app-fretboard-stats-page',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Card, Message, Select, FretboardPickerComponent],
  styles: [
    `
      .filters,
      .figures,
      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 16px;
        align-items: end;
      }
      .filters label {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 0.875rem;
        color: var(--text-color-secondary);
      }
      .filters input {
        padding: 8px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: transparent;
        color: var(--text-color);
        color-scheme: dark;
      }
      .figure span {
        display: block;
        font-size: 0.75rem;
        color: var(--text-color-secondary);
      }
      .group {
        font-size: 0.95rem;
        margin: 0 0 8px;
      }
      section + section {
        margin-top: 16px;
        padding-top: 16px;
        border-top: 1px solid var(--surface-border);
      }
      .figure strong {
        font-size: 1.25rem;
      }
      .legend {
        font-size: 0.8rem;
        color: var(--text-color-secondary);
        margin: 8px 0 0;
      }
      .tables {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 16px;
      }
      .scroll {
        overflow-x: auto;
      }
      table.data {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.875rem;
      }
      table.data th,
      table.data td {
        text-align: right;
        padding: 4px 8px;
        border-bottom: 1px solid var(--surface-border);
      }
      table.data th:first-child,
      table.data td:first-child {
        text-align: left;
      }
    `,
  ],
  template: `
    <div class="page-content">
      <h1 class="page-title">{{ 'fretboard_stats.title' | translate }}</h1>

      <div class="filters">
        <label>
          {{ 'fretboard_stats.from' | translate }}
          <input
            type="date"
            name="from"
            [ngModel]="filters().from"
            (ngModelChange)="filter({ from: $event })"
          />
        </label>
        <label>
          {{ 'fretboard_stats.to' | translate }}
          <input
            type="date"
            name="to"
            [ngModel]="filters().to"
            (ngModelChange)="filter({ to: $event })"
          />
        </label>
        <label data-testid="stats-mode">
          {{ 'fretboard_stats.mode' | translate }}
          <p-select
            [options]="modeOptions()"
            [ngModel]="filters().mode ?? ''"
            optionLabel="label"
            optionValue="value"
            (onChange)="filter({ mode: $event.value })"
          />
        </label>
        <label data-testid="stats-metric">
          {{ 'fretboard_stats.metric' | translate }}
          <p-select
            [options]="metricOptions()"
            [ngModel]="metric()"
            optionLabel="label"
            optionValue="value"
            (onChange)="metric.set($event.value)"
          />
        </label>
      </div>

      @if (failed()) {
        <p-message severity="error" [text]="'fretboard_stats.load_error' | translate" />
      }

      @if (stats(); as data) {
        <p-card>
          @for (group of summary(data); track group.title) {
            <section [attr.data-testid]="'summary-' + group.title">
              <h2 class="group">{{ 'fretboard_stats.group_' + group.title | translate }}</h2>
              <div class="figures">
                @for (figure of group.figures; track figure.key) {
                  <div class="figure" [attr.data-testid]="'figure-' + figure.key">
                    <span>{{ 'fretboard_stats.' + figure.key | translate }}</span>
                    <strong>{{ figure.value }}</strong>
                  </div>
                }
              </div>
              <p class="legend">
                {{ 'fretboard_stats.help_' + group.title | translate }}
              </p>
            </section>
          }
        </p-card>

        <p-card [header]="'fretboard_stats.heatmap' | translate">
          <app-fretboard-picker
            mode="single"
            [bare]="true"
            [lastFret]="data.scope.fretTo"
            [heat]="heat()"
            (positionsChange)="select($event)"
          />
          <p class="legend">
            {{ 'fretboard_stats.legend' | translate: { min: data.thresholds.minSample } }}
          </p>
        </p-card>

        @if (selected(); as position) {
          <p-card
            data-testid="position-detail"
            [header]="
              'fretboard_stats.position'
                | translate: { string: position.string, fret: position.fret, note: position.note }
            "
          >
            <p>
              <strong>{{ 'fretboard_stats.status_' + statusOf(position) | translate }}</strong>
              @for (reason of position.reasons; track reason) {
                · {{ 'fretboard_stats.reason_' + reason | translate }}
              }
            </p>
            <div class="figures">
              @for (figure of detail(position); track figure.key) {
                <div class="figure">
                  <span>{{ 'fretboard_stats.' + figure.key | translate }}</span>
                  <strong>{{ figure.value }}</strong>
                </div>
              }
            </div>
          </p-card>
        }

        <div class="tables">
          @for (table of tables(data); track table.title) {
            <p-card [header]="table.title | translate">
              <div class="scroll">
                <table class="data">
                  <tr>
                    <th></th>
                    <th>{{ 'fretboard_stats.attempts' | translate }}</th>
                    <th>{{ 'fretboard_stats.accuracy' | translate }}</th>
                    <th>{{ 'fretboard_stats.median' | translate }}</th>
                  </tr>
                  @for (row of table.rows; track row.name) {
                    <tr>
                      <td>{{ row.name }}</td>
                      <td>{{ row.summary.attempts }}</td>
                      <td>{{ percent(row.summary.accuracy) }}</td>
                      <td>{{ seconds(row.summary.medianMs) }}</td>
                    </tr>
                  }
                </table>
              </div>
            </p-card>
          }
        </div>
      }
    </div>
  `,
})
export class FretboardStatsPageComponent {
  private readonly api = inject(FretboardStatsService)
  private readonly t = inject(TranslateService)

  readonly filters = signal<FretboardStatsFilters>({})
  readonly metric = signal<Metric>('accuracy')
  readonly stats = signal<FretboardStats | null>(null)
  readonly failed = signal(false)
  private readonly chosen = signal<FretPosition | null>(null)
  private requests = 0

  readonly selected = computed(() => {
    const at = this.chosen()
    return (
      this.stats()?.positions.find((p) => p.string === at?.string && p.fret === at.fret) ?? null
    )
  })

  readonly heat = computed(() => {
    const metric = this.metric()
    return new Map<string, HeatCell>(
      (this.stats()?.positions ?? []).map((p) => {
        const value = this.valueOf(p, metric)
        const state = this.statusOf(p)
        const status = this.t.instant(`fretboard_stats.status_${state}`) as string
        const picked =
          p.falseSelections === 0
            ? ''
            : `, ${this.t.instant('fretboard_stats.false_selections')}: ${p.falseSelections}`
        const text =
          state === 'false_only' ? `✗${p.falseSelections}` : p.attempts === 0 ? '·' : value
        return [positionKey(p), { status: state, text, label: `${status}, ${value}${picked}` }]
      }),
    )
  })

  constructor() {
    void this.load()
  }

  filter(change: FretboardStatsFilters): void {
    this.filters.update((f) => ({ ...f, ...change }))
    void this.load()
  }

  select(positions: FretPosition[]): void {
    this.chosen.set(positions[0] ?? null)
  }

  modeOptions() {
    return ['', ...MODES].map((value) => ({
      value,
      label: this.t.instant(
        value ? `overrides.question.${value}` : 'fretboard_stats.all_modes',
      ) as string,
    }))
  }

  metricOptions() {
    return METRICS.map((value) => ({
      value,
      label: this.t.instant(`fretboard_stats.metric_${value}`) as string,
    }))
  }

  percent(value: number | null): string {
    return value === null ? '—' : `${Math.round(value * 100)}%`
  }

  seconds(ms: number | null): string {
    return ms === null ? '—' : `${(ms / 1000).toFixed(1)}s`
  }

  date(iso: string | null): string {
    return iso === null ? '—' : new Date(iso).toLocaleDateString('es-ES')
  }

  /** A position picked by mistake is not one without information. */
  statusOf(p: PositionStats): HeatCell['status'] {
    return p.status === 'unpractised' && p.falseSelections > 0 ? 'false_only' : p.status
  }

  summary(data: FretboardStats) {
    return [
      { title: 'questions', figures: this.questionFigures(data.questions) },
      { title: 'positions', figures: this.figures(data) },
    ]
  }

  private questionFigures(q: QuestionResults) {
    const of = (part: number, whole: number) =>
      whole ? `${part} ${this.t.instant('fretboard_stats.of')} ${whole}` : '—'
    return [
      { key: 'questions_correct', value: of(q.correct, q.evaluated) },
      { key: 'questions_accuracy', value: this.percent(q.accuracy) },
      { key: 'questions_partial', value: q.partial },
      { key: 'questions_incorrect', value: q.incorrect },
      { key: 'targets_found', value: of(q.targetsFound, q.targets) },
      { key: 'target_rate', value: this.percent(q.targetRate) },
      { key: 'targets_missed', value: q.targetsMissed },
      { key: 'wrong_picks', value: q.falseSelections },
      { key: 'questions_cut', value: q.skipped + q.interrupted },
    ]
  }

  private figures(data: FretboardStats) {
    const { total, coverage } = data
    return [
      { key: 'presented', value: total.presented },
      { key: 'attempts', value: total.attempts },
      { key: 'accuracy', value: this.percent(total.accuracy) },
      { key: 'mean', value: this.seconds(total.meanMs) },
      { key: 'median', value: this.seconds(total.medianMs) },
      { key: 'p90', value: this.seconds(total.p90Ms) },
      { key: 'timed_sample', value: total.timedSample },
      { key: 'coverage', value: `${coverage.practised} / ${coverage.total}` },
      { key: 'last', value: this.date(total.lastPractisedAt) },
    ]
  }

  detail(p: PositionStats) {
    return [
      { key: 'presented', value: p.presented },
      { key: 'attempts', value: p.attempts },
      { key: 'correct', value: p.correct },
      { key: 'wrong', value: p.wrong },
      { key: 'timeouts', value: p.timeouts },
      { key: 'skipped', value: p.skipped },
      { key: 'false_selections', value: p.falseSelections },
      { key: 'accuracy', value: this.percent(p.accuracy) },
      { key: 'mean', value: this.seconds(p.meanMs) },
      { key: 'median', value: this.seconds(p.medianMs) },
      { key: 'p90', value: this.seconds(p.p90Ms) },
      { key: 'last', value: this.date(p.lastPractisedAt) },
    ]
  }

  tables(data: FretboardStats) {
    const rows = <T extends AnswerSummary>(list: T[], name: (row: T) => string) =>
      list.map((summary) => ({ name: name(summary), summary }))
    return [
      { title: 'fretboard_stats.by_string', rows: rows(data.byString, (r) => String(r.string)) },
      { title: 'fretboard_stats.by_note', rows: rows(data.byNote, (r) => r.note) },
      { title: 'fretboard_stats.by_day', rows: rows(data.byDay, (r) => r.date) },
    ]
  }

  private valueOf(p: PositionStats, metric: Metric): string {
    if (metric === 'accuracy') return this.percent(p.accuracy)
    if (metric === 'speed') return this.seconds(p.medianMs)
    if (metric === 'coverage') return String(p.attempts)
    if (metric === 'errors') return String(p.wrong + p.timeouts)
    if (!p.lastPractisedAt) return '—'
    return `${Math.floor((Date.now() - Date.parse(p.lastPractisedAt)) / 86_400_000)}d`
  }

  private async load(): Promise<void> {
    const current = ++this.requests
    try {
      const stats = await this.api.get(this.filters())
      if (current !== this.requests) return
      this.stats.set(stats)
      this.failed.set(false)
    } catch {
      if (current === this.requests) this.failed.set(true)
    }
  }
}
