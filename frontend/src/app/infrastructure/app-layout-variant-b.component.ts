// PROTOTYPE layout B — "Warm Acoustic" — top nav, warm tones — delete when look & feel chosen
import { Component, signal } from '@angular/core'

@Component({
  selector: 'app-layout-b',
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
        min-height: 100vh;
        background: #fdf7ef;
        color: #3d1f0a;
        font-family: 'Georgia', 'Inter', system-ui, serif;
      }

      /* ── TOP NAV ── */
      .topnav {
        background: #2c1505;
        color: #f5e6d3;
        padding: 0 32px;
        display: flex;
        align-items: center;
        gap: 32px;
        height: 58px;
      }
      .brand {
        font-size: 17px;
        font-weight: 700;
        letter-spacing: -0.3px;
        color: #f5e6d3;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .brand-icon {
        font-size: 20px;
      }
      .nav-tabs {
        display: flex;
        gap: 4px;
        flex: 1;
      }
      .tab {
        padding: 6px 14px;
        border-radius: 6px;
        background: none;
        border: none;
        color: #c4a882;
        font-size: 13px;
        font-family: inherit;
        cursor: pointer;
        transition:
          background 0.15s,
          color 0.15s;
      }
      .tab:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #f5e6d3;
      }
      .tab.active {
        background: rgba(193, 125, 60, 0.25);
        color: #f5c89a;
        font-weight: 600;
      }
      .topnav-right {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .moon-btn {
        background: none;
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 6px;
        color: #c4a882;
        padding: 4px 10px;
        font-size: 12px;
        cursor: pointer;
      }
      .avatar {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: #c17d3c;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        font-weight: 700;
        color: #fff;
      }

      /* ── CONTENT ── */
      .page {
        max-width: 960px;
        margin: 0 auto;
        padding: 28px 24px 48px;
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      /* ── ACTIVE BANNER ── */
      .banner {
        background: #fff8f0;
        border: 1px solid #e8c9a0;
        border-left: 4px solid #c17d3c;
        border-radius: 10px;
        padding: 14px 20px;
        display: flex;
        align-items: center;
        gap: 16px;
      }
      .banner-ico {
        font-size: 22px;
      }
      .banner-body {
        flex: 1;
      }
      .banner-title {
        font-size: 14px;
        font-weight: 700;
        color: #3d1f0a;
      }
      .banner-sub {
        font-size: 12px;
        color: #8a6040;
        margin-top: 3px;
      }
      .btn-resume {
        padding: 8px 18px;
        background: #c17d3c;
        color: #fff;
        border: none;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        font-family: inherit;
      }

      /* ── ROW ── */
      .row-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
      .row-3 {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        gap: 16px;
      }

      .card {
        background: #fff;
        border: 1px solid #e8ddd0;
        border-radius: 12px;
        padding: 22px;
      }
      .card-title {
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        color: #b09070;
        margin-bottom: 16px;
        font-family: system-ui, sans-serif;
      }

      /* ── GOAL CARD ── */
      .goal-ring-wrap {
        display: flex;
        align-items: center;
        gap: 20px;
      }
      .ring {
        position: relative;
        width: 80px;
        height: 80px;
        flex-shrink: 0;
      }
      .ring svg {
        transform: rotate(-90deg);
      }
      .ring-bg {
        fill: none;
        stroke: #f0e8de;
        stroke-width: 8;
      }
      .ring-fill {
        fill: none;
        stroke: #c17d3c;
        stroke-width: 8;
        stroke-dasharray: 220;
        stroke-dashoffset: 88;
        stroke-linecap: round;
      }
      .ring-label {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        font-family: system-ui, sans-serif;
      }
      .ring-num {
        font-size: 22px;
        font-weight: 700;
        color: #3d1f0a;
        line-height: 1;
      }
      .ring-den {
        font-size: 11px;
        color: #b09070;
      }
      .goal-info .goal-big {
        font-size: 15px;
        font-weight: 700;
        color: #3d1f0a;
        margin-bottom: 6px;
        font-family: system-ui, sans-serif;
      }
      .goal-info p {
        font-size: 12px;
        color: #8a6040;
        line-height: 1.4;
        font-family: system-ui, sans-serif;
      }
      .days-row {
        display: flex;
        gap: 6px;
        margin-top: 16px;
      }
      .day {
        flex: 1;
        text-align: center;
      }
      .day-label {
        font-size: 10px;
        color: #b09070;
        font-family: system-ui, sans-serif;
      }
      .day-dot {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        margin: 4px auto 0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 9px;
      }
      .day-dot.done {
        background: #c17d3c;
      }
      .day-dot.partial {
        background: #fbbf24;
      }
      .day-dot.empty {
        background: #f0e8de;
      }
      .day-dot.today {
        border: 2px solid #c17d3c;
        background: transparent;
      }

      /* ── STATS MINI ── */
      .stat-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 10px 0;
        border-bottom: 1px solid #f0e8de;
      }
      .stat-item:last-child {
        border-bottom: none;
      }
      .s-val {
        font-size: 22px;
        font-weight: 700;
        color: #3d1f0a;
        font-family: system-ui, sans-serif;
        line-height: 1;
      }
      .s-val.amber {
        color: #c17d3c;
      }
      .s-val.green {
        color: #22c55e;
      }
      .s-lbl {
        font-size: 11px;
        color: #b09070;
        margin-top: 3px;
        font-family: system-ui, sans-serif;
        text-align: center;
      }

      /* ── PRACTICE QUEUE ── */
      .section-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;
      }
      .section-title {
        font-size: 17px;
        font-weight: 700;
        color: #3d1f0a;
      }
      .btn-gen {
        padding: 8px 18px;
        background: #c17d3c;
        color: #fff;
        border: none;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        font-family: inherit;
      }
      .pcard {
        background: #fff;
        border: 1px solid #e8ddd0;
        border-radius: 12px;
        padding: 18px 20px;
        display: flex;
        align-items: center;
        gap: 16px;
      }
      .pcard + .pcard {
        margin-top: 10px;
      }
      .pcard-ico {
        width: 46px;
        height: 46px;
        border-radius: 10px;
        background: #fdf0e0;
        border: 1px solid #e8c9a0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
        flex-shrink: 0;
      }
      .pcard-body {
        flex: 1;
      }
      .pcard-name {
        font-size: 15px;
        font-weight: 700;
        color: #3d1f0a;
      }
      .pcard-meta {
        font-size: 12px;
        color: #8a6040;
        margin-top: 3px;
        font-family: system-ui, sans-serif;
      }
      .pcard-exes {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-top: 8px;
      }
      .ex-chip {
        padding: 2px 8px;
        background: #fdf0e0;
        border: 1px solid #e8c9a0;
        border-radius: 20px;
        font-size: 11px;
        color: #8a5020;
        font-family: system-ui, sans-serif;
      }
      .pcard-acts {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .btn-start {
        padding: 8px 18px;
        background: #c17d3c;
        color: #fff;
        border: none;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        font-family: inherit;
      }
      .btn-ghost {
        padding: 7px 14px;
        background: transparent;
        border: 1px solid #e8ddd0;
        border-radius: 8px;
        font-size: 13px;
        color: #8a6040;
        cursor: pointer;
        font-family: inherit;
      }

      /* ── TIP ── */
      .tip-body {
        font-size: 15px;
        line-height: 1.7;
        color: #5a3020;
      }
      .tip-footer {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 14px;
      }
      .tip-cat {
        padding: 3px 10px;
        background: #fdf0e0;
        border: 1px solid #e8c9a0;
        border-radius: 20px;
        font-size: 11px;
        color: #8a5020;
        font-family: system-ui, sans-serif;
      }

      /* ── MASTERY ── */
      .m-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 0;
        border-bottom: 1px solid #f0e8de;
      }
      .m-item:last-child {
        border-bottom: none;
      }
      .m-name {
        flex: 1;
        font-size: 13px;
        font-family: system-ui, sans-serif;
      }
      .m-pct {
        font-size: 13px;
        font-weight: 700;
        font-family: system-ui, sans-serif;
      }
      .m-pct.hi {
        color: #22c55e;
      }
      .m-pct.mid {
        color: #f59e0b;
      }
      .m-pct.lo {
        color: #ef4444;
      }
      .m-bar {
        width: 80px;
        height: 6px;
        background: #f0e8de;
        border-radius: 3px;
        overflow: hidden;
      }
      .m-fill {
        height: 100%;
        border-radius: 3px;
      }
      .m-fill.hi {
        background: #22c55e;
      }
      .m-fill.mid {
        background: #f59e0b;
      }
      .m-fill.lo {
        background: #ef4444;
      }
    `,
  ],
  template: `
    <div class="shell">
      <!-- TOP NAV -->
      <nav class="topnav">
        <div class="brand"><span class="brand-icon">🎸</span> Guitar Planner</div>
        <div class="nav-tabs">
          @for (t of tabs; track t.id) {
            <button class="tab" [class.active]="view() === t.id" (click)="view.set(t.id)">
              {{ t.label }}
            </button>
          }
        </div>
        <div class="topnav-right">
          <button class="moon-btn">🌙</button>
          <div class="avatar">A</div>
        </div>
      </nav>

      <div class="page">
        <!-- Active practice banner -->
        <div class="banner">
          <span class="banner-ico">⏸</span>
          <div class="banner-body">
            <div class="banner-title">Práctica en pausa — Técnica · Sesión 3</div>
            <div class="banner-sub">
              Pausada hace 5 min · 23:15 de tiempo activo · 2 ejercicios pendientes
            </div>
          </div>
          <button class="btn-resume">▶ Reanudar</button>
        </div>

        <!-- Goal + Stats row -->
        <div class="row-2">
          <div class="card">
            <div class="card-title">Objetivo semanal</div>
            <div class="goal-ring-wrap">
              <div class="ring">
                <svg width="80" height="80" viewBox="0 0 80 80">
                  <circle class="ring-bg" cx="40" cy="40" r="35" />
                  <circle class="ring-fill" cx="40" cy="40" r="35" />
                </svg>
                <div class="ring-label">
                  <span class="ring-num">3</span>
                  <span class="ring-den">de 5</span>
                </div>
              </div>
              <div class="goal-info">
                <div class="goal-big">3 prácticas completadas</div>
                <p>Llevas una racha de 3 días. ¡Sigue así!</p>
              </div>
            </div>
            <div class="days-row">
              @for (d of days; track d.l) {
                <div class="day">
                  <div class="day-label">{{ d.l }}</div>
                  <div class="day-dot" [class]="d.cls"></div>
                </div>
              }
            </div>
          </div>

          <div class="card">
            <div class="card-title">Esta semana</div>
            <div class="stat-item">
              <div class="s-val amber">43 min</div>
              <div class="s-lbl">promedio por sesión</div>
            </div>
            <div class="stat-item">
              <div class="s-val green">4.1 ★</div>
              <div class="s-lbl">valoración media</div>
            </div>
            <div class="stat-item">
              <div class="s-val">3 🔥</div>
              <div class="s-lbl">días de racha</div>
            </div>
          </div>
        </div>

        <!-- Practice queue -->
        <div>
          <div class="section-head">
            <div class="section-title">Cola de prácticas</div>
            <button class="btn-gen">+ Generar práctica</button>
          </div>
          <div class="pcard">
            <div class="pcard-ico">🎵</div>
            <div class="pcard-body">
              <div class="pcard-name">Rutina demo · Normal</div>
              <div class="pcard-meta">45 min · 5 ejercicios · Técnica</div>
              <div class="pcard-exes">
                <span class="ex-chip">Escala mayor</span>
                <span class="ex-chip">Arpegios AM7</span>
                <span class="ex-chip">Cejilla F mayor</span>
                <span class="ex-chip">+2 más</span>
              </div>
            </div>
            <div class="pcard-acts">
              <button class="btn-start">▶ Iniciar</button>
              <button class="btn-ghost">↺</button>
              <button class="btn-ghost">✕</button>
            </div>
          </div>
          <div class="pcard">
            <div class="pcard-ico">🎵</div>
            <div class="pcard-body">
              <div class="pcard-name">Sesión rápida · Normal</div>
              <div class="pcard-meta">15 min · 2 ejercicios · Técnica</div>
              <div class="pcard-exes">
                <span class="ex-chip">Ligados desc.</span>
                <span class="ex-chip">Trémolo ppp</span>
              </div>
            </div>
            <div class="pcard-acts">
              <button class="btn-start">▶ Iniciar</button>
              <button class="btn-ghost">↺</button>
              <button class="btn-ghost">✕</button>
            </div>
          </div>
        </div>

        <!-- Mastery + Tip row -->
        <div class="row-2">
          <div class="card">
            <div class="card-title">Maestría actual</div>
            <div class="m-item">
              <div class="m-name">Escala mayor (Do)</div>
              <div class="m-bar"><div class="m-fill hi" style="width:78%"></div></div>
              <div class="m-pct hi">78%</div>
            </div>
            <div class="m-item">
              <div class="m-name">Arpegios AM7</div>
              <div class="m-bar"><div class="m-fill mid" style="width:62%"></div></div>
              <div class="m-pct mid">62%</div>
            </div>
            <div class="m-item">
              <div class="m-name">Cejilla F mayor</div>
              <div class="m-bar"><div class="m-fill lo" style="width:41%"></div></div>
              <div class="m-pct lo">41%</div>
            </div>
            <div class="m-item">
              <div class="m-name">Ligados descendentes</div>
              <div class="m-bar"><div class="m-fill mid" style="width:55%"></div></div>
              <div class="m-pct mid">55%</div>
            </div>
          </div>

          <div class="card">
            <div class="card-title">Consejo del día</div>
            <div class="tip-body">
              "Practica la cejilla a 60% del tempo hasta que no haya tensión en el antebrazo. La
              velocidad sin tensión siempre precede a la velocidad con tensión."
            </div>
            <div class="tip-footer"><span class="tip-cat">Técnica</span></div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LayoutVariantBComponent {
  view = signal('dashboard')

  tabs = [
    { id: 'dashboard', label: 'Inicio' },
    { id: 'stack', label: 'Prácticas' },
    { id: 'exercises', label: 'Ejercicios' },
    { id: 'repertoire', label: 'Repertorio' },
    { id: 'templates', label: 'Plantillas' },
    { id: 'statistics', label: 'Estadísticas' },
    { id: 'history', label: 'Historial' },
  ]

  days = [
    { l: 'L', cls: 'done' },
    { l: 'M', cls: 'done' },
    { l: 'X', cls: 'done' },
    { l: 'J', cls: 'today' },
    { l: 'V', cls: 'empty' },
    { l: 'S', cls: 'empty' },
    { l: 'D', cls: 'empty' },
  ]
}
