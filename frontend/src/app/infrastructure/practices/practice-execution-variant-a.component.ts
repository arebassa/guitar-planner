// PROTOTYPE variant A — "Focus Mode" — delete when done
import { Component, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import type { Practice, PlannedExercise } from '../../domain/practice'

@Component({
  selector: 'app-exec-variant-a',
  standalone: true,
  imports: [FormsModule],
  styles: [
    `
      :host {
        display: block;
      }
      .wrap {
        min-height: 100vh;
        background: #0a0a0a;
        color: #f0f0f0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        font-family: system-ui, sans-serif;
        padding: 24px;
        box-sizing: border-box;
      }
      .hud {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 20px;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(8px);
      }
      .timer {
        font-size: 22px;
        font-weight: 700;
        letter-spacing: 2px;
        color: #a0e080;
        font-family: monospace;
      }
      .progress {
        font-size: 13px;
        color: #888;
      }
      .hud-actions {
        display: flex;
        gap: 8px;
      }
      .btn {
        padding: 6px 14px;
        border-radius: 6px;
        border: 1px solid #444;
        background: #1a1a1a;
        color: #ddd;
        cursor: pointer;
        font-size: 13px;
      }
      .btn.danger {
        border-color: #c44;
        color: #f88;
      }
      .rest-label {
        font-size: 16px;
        color: #888;
        text-transform: uppercase;
        letter-spacing: 3px;
        margin-bottom: 8px;
        text-align: center;
      }
      .rest-count {
        font-size: 96px;
        font-weight: 800;
        color: #a0e080;
        font-family: monospace;
        line-height: 1;
        text-align: center;
      }
      .rest-skip {
        margin-top: 24px;
        padding: 10px 28px;
        border-radius: 8px;
        border: 1px solid #555;
        background: transparent;
        color: #888;
        cursor: pointer;
        font-size: 14px;
        display: block;
      }
      .exercise-name {
        font-size: clamp(28px, 5vw, 56px);
        font-weight: 800;
        text-align: center;
        margin-bottom: 8px;
        line-height: 1.1;
      }
      .sub {
        font-size: 16px;
        color: #666;
        text-align: center;
        margin-bottom: 48px;
      }
      .stars {
        display: flex;
        gap: 12px;
        margin-bottom: 32px;
      }
      .star {
        font-size: 40px;
        background: none;
        border: none;
        cursor: pointer;
        color: #333;
        padding: 4px;
      }
      .star.lit {
        color: #f5c518;
      }
      .extras {
        display: flex;
        gap: 16px;
        margin-bottom: 40px;
        align-items: center;
        flex-wrap: wrap;
        justify-content: center;
      }
      .extras input[type='number'] {
        background: #1a1a1a;
        border: 1px solid #333;
        color: #fff;
        padding: 8px 12px;
        border-radius: 6px;
        width: 80px;
        text-align: center;
        font-size: 14px;
      }
      .extras label {
        font-size: 13px;
        color: #666;
      }
      .extras .check-wrap {
        display: flex;
        gap: 6px;
        align-items: center;
      }
      .counter {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 36px;
      }
      .counter button {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 1px solid #444;
        background: #1a1a1a;
        color: #fff;
        font-size: 22px;
        cursor: pointer;
      }
      .counter .num {
        font-size: 28px;
        font-weight: 700;
        min-width: 48px;
        text-align: center;
        color: #a0e080;
      }
      .counter .reps-label {
        font-size: 13px;
        color: #666;
      }
      .actions {
        display: flex;
        gap: 12px;
      }
      .exec-btn {
        padding: 14px 40px;
        border-radius: 10px;
        border: none;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
      }
      .exec-btn:disabled {
        opacity: 0.3;
        cursor: default;
      }
      .exec-btn.primary {
        background: #a0e080;
        color: #0a0a0a;
      }
      .exec-btn.secondary {
        background: #222;
        color: #888;
        border: 1px solid #333;
      }
      .criterion {
        font-size: 13px;
        color: #a0e080;
        text-align: center;
        margin-bottom: 16px;
        font-style: italic;
      }
    `,
  ],
  template: `
    <div class="wrap">
      <div class="hud">
        <span class="timer">{{ elapsed() }}</span>
        <span class="progress">{{ doneCount() }} / {{ p().plannedExercises.length }}</span>
        <div class="hud-actions">
          @if (p().state === 'in_progress') {
            <button class="btn" (click)="pause.emit()">⏸ Pausar</button>
          } @else {
            <button class="btn" (click)="resume.emit()">▶ Reanudar</button>
          }
          <button class="btn danger" (click)="finish.emit()">✓ Finalizar</button>
        </div>
      </div>

      @if (p().state === 'paused') {
        <div style="text-align:center">
          <div style="font-size:64px">⏸</div>
          <p style="color:#666">Práctica en pausa</p>
          <button class="btn" (click)="resume.emit()">▶ Reanudar</button>
        </div>
      } @else if (restSecs() > 0) {
        <div class="rest-label">Descanso</div>
        <div class="rest-count">{{ restSecs() }}</div>
        <button class="rest-skip" (click)="skipRest.emit()">Saltar →</button>
      } @else if (current()) {
        <div class="exercise-name">{{ current()!.snapshotExerciseName }}</div>
        <div class="sub">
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
        <div class="stars">
          @for (s of [1, 2, 3, 4, 5]; track s) {
            <button class="star" [class.lit]="rating() >= s" (click)="rating.set(s)">★</button>
          }
        </div>
        <div class="counter">
          <button (click)="reps.set(reps() > 0 ? reps() - 1 : 0)">−</button>
          <span class="num">{{ reps() }}</span>
          <button (click)="reps.set(reps() + 1)">+</button>
          <span class="reps-label">reps</span>
        </div>
        <div class="extras">
          @if (current()!.snapshotBpm) {
            <label>BPM real <input type="number" [(ngModel)]="bpmValue" /></label>
          }
          @if (current()!.snapshotSuccessCriterion) {
            <div class="check-wrap">
              <input type="checkbox" id="cma" [(ngModel)]="criterionMet" />
              <label for="cma">Criterio ✓</label>
            </div>
          }
        </div>
        <div class="actions">
          <button
            class="exec-btn primary"
            [disabled]="rating() === 0"
            (click)="execute.emit({ rating: rating(), bpm: bpmValue, criterionMet })"
          >
            Hecho
          </button>
          <button class="exec-btn secondary" (click)="skip.emit(current()!.id)">Saltar</button>
        </div>
      } @else {
        <div style="text-align:center">
          <div style="font-size:64px;margin-bottom:16px">🎉</div>
          <p style="color:#666;margin-bottom:32px">Todos los ejercicios completados.</p>
          <button class="exec-btn primary" (click)="finish.emit()">Completar práctica</button>
        </div>
      }
    </div>
  `,
})
export class ExecVariantAComponent {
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
