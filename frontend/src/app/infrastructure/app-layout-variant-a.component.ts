// PROTOTYPE layout A — "Studio Dark" — DESIGN.md faithful — delete when look & feel chosen
import { Component, signal } from '@angular/core'

@Component({
  selector: 'app-layout-a',
  standalone: true,
  styles: [
    `
      :host {
        display: block;
      }
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }
      .shell {
        display: flex;
        height: 100vh;
        background: #0f0f0f;
        color: #e5e5e5;
        font-family: 'Inter', system-ui, sans-serif;
        overflow: hidden;
      }

      /* ── SIDEBAR ── */
      .sidebar {
        width: 240px;
        flex-shrink: 0;
        background: #111;
        border-right: 1px solid #2a2a2a;
        display: flex;
        flex-direction: column;
        overflow-y: auto;
      }
      .brand {
        padding: 20px 16px 16px;
        border-bottom: 1px solid #2a2a2a;
      }
      .brand-name {
        font-size: 15px;
        font-weight: 700;
        letter-spacing: -0.3px;
      }
      .brand-sub {
        font-size: 11px;
        color: #8a8a8a;
        margin-top: 3px;
      }
      .nav-group {
        padding: 8px 8px 0;
      }
      .nav-label {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        color: #3a3a3a;
        padding: 8px 8px 4px;
      }
      .nav-item {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 8px 10px;
        border-radius: 6px;
        background: none;
        border: none;
        color: #8a8a8a;
        font-size: 13px;
        font-family: inherit;
        cursor: pointer;
        text-align: left;
        transition:
          background 0.12s,
          color 0.12s;
      }
      .nav-item:hover {
        background: #1d1d1d;
        color: #e5e5e5;
      }
      .nav-item.active {
        background: rgba(129, 140, 248, 0.12);
        color: #818cf8;
        font-weight: 500;
        border-left: 2px solid #818cf8;
        margin-left: -2px;
        padding-left: 12px;
      }
      .nav-icon {
        width: 16px;
        text-align: center;
        font-size: 13px;
      }
      .divider {
        height: 1px;
        background: #2a2a2a;
        margin: 8px 16px;
      }
      .sidebar-footer {
        margin-top: auto;
        padding: 8px;
        border-top: 1px solid #2a2a2a;
      }

      /* ── MAIN ── */
      .main {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .topbar {
        height: 52px;
        border-bottom: 1px solid #2a2a2a;
        display: flex;
        align-items: center;
        padding: 0 24px;
        gap: 12px;
        flex-shrink: 0;
      }
      .topbar-title {
        font-size: 15px;
        font-weight: 600;
      }
      .spacer {
        flex: 1;
      }
      .icon-btn {
        background: none;
        border: 1px solid #2a2a2a;
        border-radius: 6px;
        color: #8a8a8a;
        padding: 5px 10px;
        font-size: 12px;
        cursor: pointer;
      }

      .scroll {
        flex: 1;
        overflow-y: auto;
        padding: 16px 24px 32px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      /* ── ACTIVE PRACTICE BANNER ── */
      .banner {
        background: rgba(129, 140, 248, 0.08);
        border: 1px solid rgba(129, 140, 248, 0.2);
        border-left: 3px solid #818cf8;
        border-radius: 8px;
        padding: 10px 16px;
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .pulse {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #818cf8;
        animation: blink 2s infinite;
        flex-shrink: 0;
      }
      @keyframes blink {
        0%,
        100% {
          opacity: 1;
        }
        50% {
          opacity: 0.35;
        }
      }
      .banner-body {
        flex: 1;
      }
      .banner-title {
        font-size: 13px;
        font-weight: 500;
      }
      .banner-sub {
        font-size: 11px;
        color: #8a8a8a;
        margin-top: 2px;
      }
      .btn-primary {
        padding: 6px 14px;
        background: #818cf8;
        color: #0f0f0f;
        border: none;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
      }

      /* ── GRID ── */
      .grid-2 {
        display: grid;
        grid-template-columns: 1fr 300px;
        gap: 16px;
      }
      .col-left {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .col-right {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .card {
        background: #1a1a1a;
        border: 1px solid #2a2a2a;
        border-radius: 10px;
        padding: 20px;
      }
      .card-title {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        color: #4a4a4a;
        margin-bottom: 14px;
      }
      .card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 14px;
      }
      .card-head .card-title {
        margin-bottom: 0;
      }

      /* ── WEEKLY GOAL ── */
      .goal-nums {
        display: flex;
        align-items: baseline;
        gap: 4px;
        margin-bottom: 12px;
      }
      .goal-big {
        font-size: 40px;
        font-weight: 700;
        line-height: 1;
      }
      .goal-of {
        font-size: 20px;
        color: #4a4a4a;
      }
      .goal-lbl {
        font-size: 13px;
        color: #8a8a8a;
        margin-left: 6px;
      }
      .track {
        height: 6px;
        background: #2a2a2a;
        border-radius: 3px;
        overflow: hidden;
        margin-bottom: 12px;
      }
      .fill {
        height: 100%;
        background: linear-gradient(90deg, #6366f1, #818cf8, #a5b4fc);
        border-radius: 3px;
      }
      .days {
        display: flex;
        gap: 6px;
      }
      .day {
        flex: 1;
        height: 28px;
        border-radius: 5px;
        background: #2a2a2a;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        color: #4a4a4a;
        font-weight: 500;
      }
      .day.done {
        background: #818cf8;
        color: #0f0f0f;
      }
      .day.partial {
        background: #fbbf24;
        color: #0f0f0f;
      }
      .day.today {
        border: 1px solid #818cf8;
        color: #818cf8;
      }

      /* ── PRACTICE STACK ── */
      .btn-secondary {
        padding: 5px 12px;
        background: transparent;
        border: 1px solid #818cf8;
        color: #818cf8;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .pcard {
        background: #111;
        border: 1px solid #2a2a2a;
        border-radius: 8px;
        padding: 14px 16px;
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 8px;
      }
      .pcard:last-child {
        margin-bottom: 0;
      }
      .pc-ico {
        width: 36px;
        height: 36px;
        border-radius: 8px;
        background: rgba(129, 140, 248, 0.1);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 15px;
        flex-shrink: 0;
      }
      .pc-body {
        flex: 1;
        min-width: 0;
      }
      .pc-name {
        font-size: 13px;
        font-weight: 500;
      }
      .pc-meta {
        font-size: 11px;
        color: #8a8a8a;
        margin-top: 2px;
      }
      .pc-tag {
        display: inline-block;
        padding: 1px 6px;
        border-radius: 4px;
        font-size: 10px;
        background: rgba(251, 191, 36, 0.12);
        color: #fbbf24;
        margin-left: 6px;
      }
      .pc-acts {
        display: flex;
        gap: 6px;
      }
      .sm-btn {
        padding: 4px 10px;
        border-radius: 5px;
        font-size: 11px;
        font-weight: 600;
        border: none;
        cursor: pointer;
      }
      .sm-btn.start {
        background: #818cf8;
        color: #0f0f0f;
      }
      .sm-btn.ghost {
        background: #2a2a2a;
        color: #8a8a8a;
      }

      /* ── RIGHT COLUMN ── */
      .stat-row {
        display: flex;
        justify-content: space-between;
        padding: 8px 0;
        border-bottom: 1px solid #2a2a2a;
        font-size: 13px;
      }
      .stat-row:last-child {
        border-bottom: none;
      }
      .s-lbl {
        color: #8a8a8a;
      }
      .s-val {
        font-weight: 500;
      }
      .s-val.ok {
        color: #4ade80;
      }
      .s-val.warn {
        color: #fbbf24;
      }
      .s-val.primary {
        color: #818cf8;
      }

      .m-item {
        margin-bottom: 10px;
      }
      .m-item:last-child {
        margin-bottom: 0;
      }
      .m-head {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        color: #8a8a8a;
        margin-bottom: 4px;
      }
      .m-bar {
        height: 4px;
        background: #2a2a2a;
        border-radius: 2px;
        overflow: hidden;
      }
      .m-fill {
        height: 100%;
        border-radius: 2px;
      }
      .m-fill.hi {
        background: #4ade80;
      }
      .m-fill.mid {
        background: #fbbf24;
      }
      .m-fill.lo {
        background: #f87171;
      }
      .m-score.hi {
        color: #4ade80;
      }
      .m-score.mid {
        color: #fbbf24;
      }
      .m-score.lo {
        color: #f87171;
      }

      .tip-text {
        font-size: 13px;
        line-height: 1.6;
        color: #c5c5c5;
      }
      .tip-tag {
        display: inline-block;
        margin-top: 10px;
        padding: 2px 8px;
        border-radius: 4px;
        font-size: 10px;
        background: rgba(129, 140, 248, 0.1);
        color: #818cf8;
      }
    `,
  ],
  template: `
    <div class="shell">
      <!-- SIDEBAR -->
      <aside class="sidebar">
        <div class="brand">
          <div class="brand-name">🎸 Guitar Planner</div>
          <div class="brand-sub">Practice management</div>
        </div>
        <div class="nav-group">
          <button
            class="nav-item"
            [class.active]="view() === 'dashboard'"
            (click)="view.set('dashboard')"
          >
            <span class="nav-icon">⬡</span> Dashboard
          </button>
          <button class="nav-item" [class.active]="view() === 'stack'" (click)="view.set('stack')">
            <span class="nav-icon">▶</span> Practice Stack
          </button>
        </div>
        <div class="divider"></div>
        <div class="nav-group">
          <div class="nav-label">Library</div>
          <button
            class="nav-item"
            [class.active]="view() === 'exercises'"
            (click)="view.set('exercises')"
          >
            <span class="nav-icon">📚</span> Exercises
          </button>
          <button
            class="nav-item"
            [class.active]="view() === 'repertoire'"
            (click)="view.set('repertoire')"
          >
            <span class="nav-icon">🎸</span> Repertoire
          </button>
          <button
            class="nav-item"
            [class.active]="view() === 'categories'"
            (click)="view.set('categories')"
          >
            <span class="nav-icon">🏷</span> Categories
          </button>
          <button
            class="nav-item"
            [class.active]="view() === 'templates'"
            (click)="view.set('templates')"
          >
            <span class="nav-icon">📐</span> Templates
          </button>
        </div>
        <div class="divider"></div>
        <div class="nav-group">
          <div class="nav-label">Progress</div>
          <button
            class="nav-item"
            [class.active]="view() === 'statistics'"
            (click)="view.set('statistics')"
          >
            <span class="nav-icon">📊</span> Statistics
          </button>
          <button
            class="nav-item"
            [class.active]="view() === 'progressions'"
            (click)="view.set('progressions')"
          >
            <span class="nav-icon">📈</span> Progressions
          </button>
          <button
            class="nav-item"
            [class.active]="view() === 'history'"
            (click)="view.set('history')"
          >
            <span class="nav-icon">🕐</span> History
          </button>
        </div>
        <div class="sidebar-footer">
          <button
            class="nav-item"
            [class.active]="view() === 'settings'"
            (click)="view.set('settings')"
          >
            <span class="nav-icon">⚙️</span> Settings
          </button>
        </div>
      </aside>

      <!-- MAIN -->
      <div class="main">
        <div class="topbar">
          <span class="topbar-title">Dashboard</span>
          <span class="spacer"></span>
          <button class="icon-btn">☀ Modo claro</button>
        </div>
        <div class="scroll">
          <!-- Active practice banner -->
          <div class="banner">
            <div class="pulse"></div>
            <div class="banner-body">
              <div class="banner-title">Técnica · Sesión 3 — en pausa</div>
              <div class="banner-sub">23:15 transcurridos · 2 ejercicios pendientes</div>
            </div>
            <button class="btn-primary">▶ Reanudar</button>
          </div>

          <div class="grid-2">
            <!-- Left column -->
            <div class="col-left">
              <!-- Weekly goal -->
              <div class="card">
                <div class="card-title">Objetivo semanal</div>
                <div class="goal-nums">
                  <span class="goal-big">3</span>
                  <span class="goal-of">/ 5</span>
                  <span class="goal-lbl">prácticas completadas</span>
                </div>
                <div class="track"><div class="fill" style="width:60%"></div></div>
                <div class="days">
                  <div class="day done">L</div>
                  <div class="day done">M</div>
                  <div class="day done">X</div>
                  <div class="day today">J</div>
                  <div class="day">V</div>
                  <div class="day">S</div>
                  <div class="day">D</div>
                </div>
              </div>

              <!-- Practice stack -->
              <div class="card">
                <div class="card-head">
                  <div class="card-title">Cola de prácticas (2)</div>
                  <button class="btn-primary" style="font-size:11px">+ Generar</button>
                </div>
                <div class="pcard">
                  <div class="pc-ico">🎵</div>
                  <div class="pc-body">
                    <div class="pc-name">Rutina demo · Normal</div>
                    <div class="pc-meta">
                      45 min · 5 ejercicios · Técnica<span class="pc-tag">⚠ 18 días</span>
                    </div>
                  </div>
                  <div class="pc-acts">
                    <button class="sm-btn start">▶ Iniciar</button>
                    <button class="sm-btn ghost">↺</button>
                    <button class="sm-btn ghost">✕</button>
                  </div>
                </div>
                <div class="pcard">
                  <div class="pc-ico">🎵</div>
                  <div class="pc-body">
                    <div class="pc-name">Sesión rápida · Normal</div>
                    <div class="pc-meta">15 min · 2 ejercicios · Técnica</div>
                  </div>
                  <div class="pc-acts">
                    <button class="sm-btn start">▶ Iniciar</button>
                    <button class="sm-btn ghost">↺</button>
                    <button class="sm-btn ghost">✕</button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Right column -->
            <div class="col-right">
              <div class="card">
                <div class="card-title">Últimas sesiones</div>
                <div class="stat-row">
                  <span class="s-lbl">Ayer</span><span class="s-val primary">42 min · 4.3★</span>
                </div>
                <div class="stat-row">
                  <span class="s-lbl">Martes</span><span class="s-val">35 min · 3.8★</span>
                </div>
                <div class="stat-row">
                  <span class="s-lbl">Lunes</span><span class="s-val">51 min · 4.5★</span>
                </div>
                <div class="stat-row">
                  <span class="s-lbl">Media 7d</span><span class="s-val ok">43 min</span>
                </div>
                <div class="stat-row">
                  <span class="s-lbl">Racha actual</span><span class="s-val warn">3 días 🔥</span>
                </div>
              </div>

              <div class="card">
                <div class="card-title">Maestría</div>
                <div class="m-item">
                  <div class="m-head">
                    <span>Escala mayor (Do)</span><span class="m-score hi">78%</span>
                  </div>
                  <div class="m-bar"><div class="m-fill hi" style="width:78%"></div></div>
                </div>
                <div class="m-item">
                  <div class="m-head">
                    <span>Arpegios AM7</span><span class="m-score mid">62%</span>
                  </div>
                  <div class="m-bar"><div class="m-fill mid" style="width:62%"></div></div>
                </div>
                <div class="m-item">
                  <div class="m-head">
                    <span>Cejilla F mayor</span><span class="m-score lo">41%</span>
                  </div>
                  <div class="m-bar"><div class="m-fill lo" style="width:41%"></div></div>
                </div>
                <div class="m-item">
                  <div class="m-head">
                    <span>Ligados desc.</span><span class="m-score mid">55%</span>
                  </div>
                  <div class="m-bar"><div class="m-fill mid" style="width:55%"></div></div>
                </div>
              </div>

              <div class="card">
                <div class="card-title">Consejo del día</div>
                <div class="tip-text">
                  Practica la cejilla a 60% del tempo hasta que no haya tensión en el antebrazo.
                  Velocidad sin tensión, siempre.
                </div>
                <div class="tip-tag">Técnica</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LayoutVariantAComponent {
  view = signal('dashboard')
}
