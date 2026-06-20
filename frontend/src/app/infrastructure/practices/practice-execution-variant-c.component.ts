// PROTOTYPE variant C — "Stepper" — delete when done
import { Component, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import type { Practice, PlannedExercise } from '../../domain/practice'

@Component({
  selector: 'app-exec-variant-c',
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
      .page {
        min-height: 100vh;
        background: #fafafa;
        font-family: system-ui, sans-serif;
        display: flex;
        flex-direction: column;
      }
      .stepper-wrap {
        background: #fff;
        border-bottom: 1px solid #eee;
        padding: 16px 20px;
        overflow-x: auto;
      }
      .stepper {
        display: flex;
        align-items: center;
        min-width: max-content;
      }
      .step-circle {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 2px solid #ddd;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        font-weight: 700;
        color: #bbb;
        background: #fff;
        flex-shrink: 0;
      }
      .step-circle.done {
        background: #4caf50;
        border-color: #4caf50;
        color: #fff;
      }
      .step-circle.current {
        background: #1976d2;
        border-color: #1976d2;
        color: #fff;
        box-shadow: 0 0 0 4px rgba(25, 118, 210, 0.2);
      }
      .step-circle.skipped {
        background: #ff9800;
        border-color: #ff9800;
        color: #fff;
      }
      .step-line {
        width: 32px;
        height: 2px;
        background: #eee;
        flex-shrink: 0;
      }
      .step-line.done {
        background: #4caf50;
      }
      .float-bar {
        position: fixed;
        top: 16px;
        right: 16px;
        background: rgba(255, 255, 255, 0.95);
        border: 1px solid #eee;
        border-radius: 12px;
        padding: 10px 16px;
        display: flex;
        align-items: center;
        gap: 10px;
        box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
        z-index: 100;
      }
      .timer {
        font-family: monospace;
        font-size: 20px;
        font-weight: 700;
        color: #1976d2;
        letter-spacing: 2px;
      }
      .icon-btn {
        background: none;
        border: 1px solid #eee;
        border-radius: 8px;
        padding: 4px 10px;
        cursor: pointer;
        font-size: 16px;
      }
      .center {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
      }
      .card {
        background: #fff;
        border-radius: 16px;
        box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
        padding: 40px 48px;
        max-width: 560px;
        width: 100%;
      }
      .step-label {
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 2px;
        color: #1976d2;
        margin-bottom: 8px;
      }
      .ex-name {
        font-size: 32px;
        font-weight: 800;
        color: #111;
        margin: 0 0 6px;
      }
      .ex-meta {
        font-size: 14px;
        color: #999;
        margin-bottom: 20px;
      }
      .criterion {
        background: #e3f2fd;
        border-radius: 8px;
        padding: 10px 14px;
        font-size: 13px;
        color: #1565c0;
        margin-bottom: 20px;
      }
      .rating-label {
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: #999;
        margin-bottom: 8px;
      }
      .stars {
        display: flex;
        gap: 8px;
        margin-bottom: 20px;
      }
      .star {
        font-size: 32px;
        background: none;
        border: none;
        cursor: pointer;
        color: #ddd;
      }
      .star.lit {
        color: #f5c518;
      }
      .extras-row {
        display: flex;
        gap: 16px;
        align-items: flex-end;
        margin-bottom: 24px;
        flex-wrap: wrap;
      }
      .extras-row .field {
        flex: 1;
        min-width: 100px;
      }
      .extras-row .field label {
        display: block;
        font-size: 11px;
        color: #999;
        text-transform: uppercase;
        letter-spacing: 1px;
        margin-bottom: 4px;
      }
      .extras-row input[type='number'] {
        width: 100%;
        padding: 8px;
        border: 1px solid #eee;
        border-radius: 6px;
        font-size: 14px;
      }
      .check-row {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 14px;
        color: #333;
      }
      .counter-inline {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .counter-inline button {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 1px solid #ddd;
        background: #fff;
        cursor: pointer;
      }
      .counter-inline .num {
        font-size: 18px;
        font-weight: 700;
        color: #1976d2;
        min-width: 28px;
        text-align: center;
      }
      .card-actions {
        display: flex;
        gap: 10px;
      }
      .c-btn {
        flex: 1;
        padding: 13px;
        border-radius: 10px;
        border: none;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
      }
      .c-btn:disabled {
        opacity: 0.3;
        cursor: default;
      }
      .c-btn.primary {
        background: #1976d2;
        color: #fff;
      }
      .c-btn.ghost {
        background: #f5f5f5;
        color: #999;
      }
      .state-card {
        text-align: center;
      }
      .rest-count {
        font-size: 72px;
        font-weight: 800;
        color: #1976d2;
        font-family: monospace;
      }
    `,
  ],
  template: `
    <div class="page">
      <div class="stepper-wrap">
        <div class="stepper">
          @for (pe of p().plannedExercises; track pe.id; let i = $index, last = $last) {
            <div
              class="step-circle"
              [class.done]="pe.state === 'performed'"
              [class.skipped]="pe.state === 'skipped' || pe.state === 'not_performed'"
              [class.current]="pe.state === 'pending' && pe.id === current()?.id"
              [title]="pe.snapshotExerciseName"
            >
              @if (pe.state === 'performed') {
                ✓
              } @else if (pe.state === 'skipped' || pe.state === 'not_performed') {
                ✗
              } @else {
                {{ i + 1 }}
              }
            </div>
            @if (!last) {
              <div class="step-line" [class.done]="pe.state === 'performed'"></div>
            }
          }
        </div>
      </div>

      <div class="float-bar">
        <span class="timer">{{ elapsed() }}</span>
        @if (p().state === 'in_progress') {
          <button class="icon-btn" (click)="pause.emit()" title="Pausar">⏸</button>
        } @else {
          <button class="icon-btn" (click)="resume.emit()" title="Reanudar">▶</button>
        }
        <button class="icon-btn" (click)="finish.emit()" title="Finalizar">⏹</button>
      </div>

      <div class="center">
        @if (p().state === 'paused') {
          <div class="card state-card">
            <div style="font-size:64px">⏸</div>
            <h3 style="margin:12px 0 8px;font-size:24px">Práctica pausada</h3>
            <p style="color:#999;margin-bottom:24px">El cronómetro está detenido.</p>
            <button
              class="c-btn primary"
              style="max-width:200px;margin:auto;display:block"
              (click)="resume.emit()"
            >
              ▶ Reanudar
            </button>
          </div>
        } @else if (restSecs() > 0) {
          <div class="card state-card">
            <div style="font-size:48px">💆</div>
            <h3 style="margin:12px 0 4px;font-size:24px">Descanso</h3>
            <div class="rest-count">{{ restSecs() }}</div>
            <button
              class="c-btn ghost"
              style="max-width:180px;margin:16px auto 0;display:block"
              (click)="skipRest.emit()"
            >
              Saltar →
            </button>
          </div>
        } @else if (current()) {
          <div class="card">
            <div class="step-label">
              Ejercicio {{ doneCount() + 1 }} de {{ p().plannedExercises.length }}
            </div>
            <h2 class="ex-name">{{ current()!.snapshotExerciseName }}</h2>
            <div class="ex-meta">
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
              <div class="criterion">🎯 {{ current()!.snapshotSuccessCriterion }}</div>
            }
            <div class="rating-label">Valoración *</div>
            <div class="stars">
              @for (s of [1, 2, 3, 4, 5]; track s) {
                <button class="star" [class.lit]="rating() >= s" (click)="rating.set(s)">★</button>
              }
            </div>
            <div class="extras-row">
              <div class="field">
                <label>Repeticiones</label>
                <div class="counter-inline">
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
                  <label>&nbsp;</label>
                  <div class="check-row">
                    <input type="checkbox" id="cmc" [(ngModel)]="criterionMet" />
                    <label for="cmc">Criterio ✓</label>
                  </div>
                </div>
              }
            </div>
            <div class="card-actions">
              <button
                class="c-btn primary"
                [disabled]="rating() === 0"
                (click)="execute.emit({ rating: rating(), bpm: bpmValue, criterionMet })"
              >
                ✓ Hecho
              </button>
              <button class="c-btn ghost" (click)="skip.emit(current()!.id)">Saltar</button>
            </div>
          </div>
        } @else {
          <div class="card state-card">
            <div style="font-size:64px">🎉</div>
            <h3 style="margin:12px 0 8px;font-size:24px">¡Completado!</h3>
            <p style="color:#999;margin-bottom:24px">Has terminado todos los ejercicios.</p>
            <button
              class="c-btn primary"
              style="max-width:220px;margin:auto;display:block"
              (click)="finish.emit()"
            >
              Completar práctica
            </button>
          </div>
        }
      </div>
    </div>
  `,
})
export class ExecVariantCComponent {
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
}
