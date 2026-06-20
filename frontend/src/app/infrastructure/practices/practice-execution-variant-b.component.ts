// PROTOTYPE variant B — "Coach Panel" — delete when done
import { Component, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import type { Practice, PlannedExercise } from '../../domain/practice'

const STATE_COLOR: Record<string, string> = {
  pending: '#bbb',
  performed: '#4caf50',
  skipped: '#ff9800',
  not_performed: '#f44336',
}
const STATE_LABEL: Record<string, string> = {
  pending: '·',
  performed: '✓',
  skipped: '⟩',
  not_performed: '✗',
}

@Component({
  selector: 'app-exec-variant-b',
  standalone: true,
  imports: [FormsModule],
  styles: [
    `
      :host {
        display: block;
      }
      * {
        box-sizing: border-box;
      }
      .layout {
        display: grid;
        grid-template-rows: 56px 1fr;
        grid-template-columns: 280px 1fr;
        height: 100vh;
        font-family: system-ui, sans-serif;
        background: #f5f5f5;
      }
      .topbar {
        grid-column: 1 / -1;
        background: #1a1a2e;
        color: #fff;
        display: flex;
        align-items: center;
        padding: 0 20px;
        gap: 16px;
      }
      .topbar h1 {
        font-size: 15px;
        font-weight: 600;
        margin: 0;
      }
      .progress-bar {
        flex: 1;
        height: 6px;
        background: #333;
        border-radius: 3px;
        overflow: hidden;
      }
      .progress-fill {
        height: 100%;
        background: #7ec8e3;
        border-radius: 3px;
        transition: width 0.3s;
      }
      .timer {
        font-family: monospace;
        font-size: 20px;
        font-weight: 700;
        color: #7ec8e3;
        letter-spacing: 2px;
      }
      .top-btn {
        padding: 6px 14px;
        border-radius: 6px;
        border: none;
        cursor: pointer;
        font-size: 13px;
        font-weight: 600;
      }
      .pause-btn {
        background: #ffd166;
        color: #333;
      }
      .finish-btn {
        background: #06d6a0;
        color: #1a1a2e;
      }
      .sidebar {
        background: #fff;
        border-right: 1px solid #e0e0e0;
        overflow-y: auto;
        padding: 12px 0;
      }
      .sidebar-title {
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: #999;
        padding: 8px 16px;
      }
      .pe-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 16px;
        border-left: 3px solid transparent;
      }
      .pe-item.is-current {
        background: #e8f5e9;
        border-left-color: #4caf50;
      }
      .pe-badge {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 700;
        color: #fff;
        flex-shrink: 0;
      }
      .pe-name {
        font-size: 13px;
        color: #333;
      }
      .pe-sub {
        font-size: 11px;
        color: #999;
      }
      .main {
        padding: 32px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
      }
      .main h2 {
        font-size: 28px;
        font-weight: 800;
        margin: 0 0 4px;
        color: #1a1a2e;
      }
      .meta {
        font-size: 14px;
        color: #888;
        margin-bottom: 24px;
      }
      .criterion-box {
        background: #e8f5e9;
        border-left: 4px solid #4caf50;
        padding: 10px 14px;
        border-radius: 4px;
        font-size: 13px;
        color: #2e7d32;
        margin-bottom: 20px;
      }
      .form-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
        margin-bottom: 24px;
      }
      .field label {
        display: block;
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: #999;
        margin-bottom: 6px;
      }
      .stars-row {
        display: flex;
        gap: 6px;
      }
      .star {
        font-size: 28px;
        background: none;
        border: none;
        cursor: pointer;
        color: #ddd;
      }
      .star.lit {
        color: #f5c518;
      }
      input[type='number'] {
        width: 100%;
        padding: 8px 10px;
        border: 1px solid #ddd;
        border-radius: 6px;
        font-size: 14px;
      }
      .check-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        color: #333;
        margin-top: 4px;
      }
      .counter-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .counter-row button {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 1px solid #ddd;
        background: #fff;
        cursor: pointer;
        font-size: 18px;
      }
      .counter-row .num {
        font-size: 24px;
        font-weight: 700;
        color: #1a1a2e;
        min-width: 36px;
        text-align: center;
      }
      .action-row {
        display: flex;
        gap: 12px;
        margin-top: auto;
        padding-top: 24px;
      }
      .exec-btn {
        padding: 12px 32px;
        border-radius: 8px;
        border: none;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
      }
      .exec-btn:disabled {
        opacity: 0.35;
        cursor: default;
      }
      .exec-btn.primary {
        background: #1a1a2e;
        color: #fff;
      }
      .exec-btn.secondary {
        background: #f5f5f5;
        color: #666;
        border: 1px solid #ddd;
      }
      .center-state {
        grid-column: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        gap: 16px;
      }
      .rest-num {
        font-size: 80px;
        font-weight: 800;
        color: #1a1a2e;
        font-family: monospace;
      }
    `,
  ],
  template: `
    <div class="layout">
      <div class="topbar">
        <h1>Ejecución de práctica</h1>
        <div class="progress-bar">
          <div
            class="progress-fill"
            [style.width.%]="
              p().plannedExercises.length > 0
                ? (doneCount() / p().plannedExercises.length) * 100
                : 0
            "
          ></div>
        </div>
        <span class="timer">{{ elapsed() }}</span>
        @if (p().state === 'in_progress') {
          <button class="top-btn pause-btn" (click)="pause.emit()">⏸ Pausar</button>
        } @else {
          <button class="top-btn pause-btn" (click)="resume.emit()">▶ Reanudar</button>
        }
        <button class="top-btn finish-btn" (click)="finish.emit()">Finalizar</button>
      </div>

      <div class="sidebar">
        <div class="sidebar-title">Ejercicios</div>
        @for (pe of p().plannedExercises; track pe.id) {
          <div class="pe-item" [class.is-current]="pe.id === current()?.id">
            <div class="pe-badge" [style.background]="stateColor(pe.state)">
              {{ stateLabel(pe.state) }}
            </div>
            <div>
              <div class="pe-name">{{ pe.snapshotExerciseName }}</div>
              <div class="pe-sub">
                {{ pe.plannedDurationMinutes }} min · D{{ pe.snapshotDifficulty }}
              </div>
            </div>
          </div>
        }
      </div>

      @if (p().state === 'paused') {
        <div class="center-state">
          <div style="font-size:48px">⏸</div>
          <p style="color:#999">Práctica pausada</p>
          <button class="exec-btn primary" (click)="resume.emit()">▶ Reanudar</button>
        </div>
      } @else if (restSecs() > 0) {
        <div class="center-state">
          <div style="font-size:13px;color:#999;text-transform:uppercase;letter-spacing:2px">
            Descanso
          </div>
          <div class="rest-num">{{ restSecs() }}</div>
          <button class="exec-btn secondary" (click)="skipRest.emit()">Saltar descanso</button>
        </div>
      } @else if (current()) {
        <div class="main">
          <h2>{{ current()!.snapshotExerciseName }}</h2>
          <div class="meta">
            @if (current()!.snapshotVariationName) {
              {{ current()!.snapshotVariationName }} ·
            }
            Dificultad {{ current()!.snapshotDifficulty }}/5
            @if (current()!.snapshotBpm) {
              · {{ current()!.snapshotBpm }} BPM
            }
            · {{ current()!.plannedDurationMinutes }} min
          </div>
          @if (current()!.snapshotSuccessCriterion) {
            <div class="criterion-box">🎯 {{ current()!.snapshotSuccessCriterion }}</div>
          }
          <div class="form-grid">
            <div class="field">
              <label>Valoración *</label>
              <div class="stars-row">
                @for (s of [1, 2, 3, 4, 5]; track s) {
                  <button class="star" [class.lit]="rating() >= s" (click)="rating.set(s)">
                    ★
                  </button>
                }
              </div>
            </div>
            <div class="field">
              <label>Repeticiones</label>
              <div class="counter-row">
                <button (click)="reps.set(reps() > 0 ? reps() - 1 : 0)">−</button>
                <span class="num">{{ reps() }}</span>
                <button (click)="reps.set(reps() + 1)">+</button>
              </div>
            </div>
            @if (current()!.snapshotBpm) {
              <div class="field">
                <label>BPM real</label>
                <input type="number" [(ngModel)]="bpmValue" min="20" max="400" />
              </div>
            }
            @if (current()!.snapshotSuccessCriterion) {
              <div class="field">
                <label>Criterio</label>
                <div class="check-row">
                  <input type="checkbox" id="cmb" [(ngModel)]="criterionMet" />
                  <label for="cmb">Criterio cumplido</label>
                </div>
              </div>
            }
          </div>
          <div class="action-row">
            <button
              class="exec-btn primary"
              [disabled]="rating() === 0"
              (click)="execute.emit({ rating: rating(), bpm: bpmValue, criterionMet })"
            >
              ✓ Ejercicio hecho
            </button>
            <button class="exec-btn secondary" (click)="skip.emit(current()!.id)">Saltar</button>
          </div>
        </div>
      } @else {
        <div class="center-state">
          <div style="font-size:48px">🎉</div>
          <h2 style="color:#1a1a2e">¡Completado!</h2>
          <button class="exec-btn primary" (click)="finish.emit()">Completar práctica</button>
        </div>
      }
    </div>
  `,
})
export class ExecVariantBComponent {
  readonly p = input.required<Practice>({ alias: 'practice' })
  readonly elapsed = input.required<string>()
  readonly restSecs = input.required<number>()
  readonly doneCount = input.required<number>()
  readonly current = input.required<PlannedExercise | null>()

  readonly pause = output<void>()
  readonly resume = output<void>()
  readonly finish = output<void>()
  readonly execute = output<{ rating: number; bpm: number | null; criterionMet: boolean | null }>()
  readonly skip = output<string>()
  readonly skipRest = output<void>()

  rating = signal(0)
  reps = signal(0)
  bpmValue: number | null = null
  criterionMet: boolean | null = null

  stateColor(s: string) {
    return STATE_COLOR[s] ?? '#bbb'
  }
  stateLabel(s: string) {
    return STATE_LABEL[s] ?? '?'
  }
}
