// PROTOTYPE layout C — "Focus Terminal" — icon rail, minimal, dense — delete when look & feel chosen
import { Component, signal } from '@angular/core'

const NAV = [
  { id: 'dashboard', ico: '⬡', label: 'Dashboard' },
  { id: 'stack', ico: '▶', label: 'Practice Stack' },
  { id: 'exercises', ico: '≡', label: 'Exercises' },
  { id: 'repertoire', ico: '♪', label: 'Repertoire' },
  { id: 'categories', ico: '#', label: 'Categories' },
  { id: 'templates', ico: '⊡', label: 'Templates' },
  { id: 'statistics', ico: '∿', label: 'Statistics' },
  { id: 'progressions', ico: '↗', label: 'Progressions' },
  { id: 'history', ico: '⌛', label: 'History' },
]

@Component({
  selector: 'app-layout-c',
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
        background: #0a0a0a;
        color: #b0b0b0;
        font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace;
        overflow: hidden;
      }

      /* ── RAIL ── */
      .rail {
        width: 52px;
        flex-shrink: 0;
        background: #0d0d0d;
        border-right: 1px solid #1a1a1a;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 12px 0;
        gap: 2px;
      }
      .logo-ico {
        font-size: 18px;
        padding: 8px;
        margin-bottom: 8px;
        color: #4ade80;
      }
      .rail-divider {
        width: 28px;
        height: 1px;
        background: #1a1a1a;
        margin: 6px 0;
      }
      .rail-btn {
        width: 36px;
        height: 36px;
        border-radius: 8px;
        background: none;
        border: none;
        color: #4a4a4a;
        font-size: 14px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition:
          background 0.1s,
          color 0.1s;
        position: relative;
        font-family: inherit;
      }
      .rail-btn:hover {
        background: #1a1a1a;
        color: #b0b0b0;
      }
      .rail-btn.active {
        background: rgba(74, 222, 128, 0.1);
        color: #4ade80;
      }
      .rail-foot {
        margin-top: auto;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
      }
      .rail-foot .rail-btn {
        color: #4a4a4a;
      }

      /* ── MAIN ── */
      .main {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .bar {
        height: 36px;
        background: #0d0d0d;
        border-bottom: 1px solid #1a1a1a;
        display: flex;
        align-items: center;
        padding: 0 16px;
        gap: 16px;
        flex-shrink: 0;
      }
      .bar-path {
        font-size: 12px;
        color: #4a4a4a;
      }
      .bar-path span {
        color: #b0b0b0;
      }
      .bar-spacer {
        flex: 1;
      }
      .bar-time {
        font-size: 11px;
        color: #4a4a4a;
      }
      .bar-mode {
        padding: 2px 8px;
        border: 1px solid #1a1a1a;
        border-radius: 3px;
        background: none;
        color: #4a4a4a;
        font-size: 10px;
        font-family: inherit;
        cursor: pointer;
      }

      .scroll {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      /* ── ACTIVE BANNER ── */
      .banner {
        border: 1px solid rgba(74, 222, 128, 0.25);
        border-left: 2px solid #4ade80;
        border-radius: 4px;
        padding: 8px 12px;
        display: flex;
        align-items: center;
        gap: 10px;
        background: rgba(74, 222, 128, 0.04);
      }
      .banner-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #4ade80;
        animation: pulse 2s infinite;
        flex-shrink: 0;
      }
      @keyframes pulse {
        0%,
        100% {
          opacity: 1;
        }
        50% {
          opacity: 0.3;
        }
      }
      .banner-text {
        flex: 1;
        font-size: 12px;
      }
      .banner-text strong {
        color: #e0e0e0;
      }
      .banner-text span {
        color: #5a5a5a;
      }
      .resume-btn {
        padding: 3px 10px;
        background: rgba(74, 222, 128, 0.12);
        border: 1px solid rgba(74, 222, 128, 0.3);
        border-radius: 3px;
        color: #4ade80;
        font-size: 11px;
        cursor: pointer;
        font-family: inherit;
      }

      /* ── SECTION HEADING ── */
      .sec {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 2px;
        color: #3a3a3a;
        padding: 4px 0 8px;
        border-bottom: 1px solid #1a1a1a;
        margin-bottom: 8px;
      }

      /* ── GOAL BAR ── */
      .goal-line {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 12px;
      }
      .g-key {
        color: #5a5a5a;
        width: 80px;
        flex-shrink: 0;
      }
      .g-track {
        flex: 1;
        height: 4px;
        background: #1a1a1a;
        border-radius: 2px;
        overflow: hidden;
      }
      .g-fill {
        height: 100%;
        background: #4ade80;
        border-radius: 2px;
      }
      .g-val {
        color: #e0e0e0;
        font-size: 12px;
        width: 60px;
        text-align: right;
      }
      .g-extra {
        color: #5a5a5a;
        font-size: 11px;
      }
      .days-inline {
        display: flex;
        gap: 4px;
      }
      .d {
        width: 18px;
        height: 18px;
        border-radius: 2px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 9px;
      }
      .d.done {
        background: rgba(74, 222, 128, 0.3);
        color: #4ade80;
      }
      .d.today {
        border: 1px solid #4ade80;
        color: #4ade80;
      }
      .d.empty {
        background: #151515;
        color: #3a3a3a;
      }

      /* ── QUEUE TABLE ── */
      .table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12px;
      }
      .table th {
        text-align: left;
        padding: 6px 10px;
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        color: #3a3a3a;
        border-bottom: 1px solid #1a1a1a;
        font-weight: 400;
      }
      .table td {
        padding: 8px 10px;
        border-bottom: 1px solid #111;
        vertical-align: middle;
      }
      .table tr:last-child td {
        border-bottom: none;
      }
      .table tr:hover td {
        background: #111;
      }
      .t-name {
        color: #e0e0e0;
      }
      .t-meta {
        color: #5a5a5a;
        font-size: 11px;
        margin-top: 2px;
      }
      .t-tag {
        display: inline-block;
        padding: 1px 5px;
        border: 1px solid rgba(251, 191, 36, 0.3);
        border-radius: 2px;
        color: #fbbf24;
        font-size: 10px;
      }
      .t-btn {
        padding: 3px 8px;
        border-radius: 3px;
        font-size: 11px;
        font-family: inherit;
        cursor: pointer;
        border: none;
      }
      .t-btn.start {
        background: rgba(74, 222, 128, 0.15);
        color: #4ade80;
        border: 1px solid rgba(74, 222, 128, 0.3);
      }
      .t-btn.ghost {
        background: none;
        color: #4a4a4a;
        border: 1px solid #1a1a1a;
        margin-left: 4px;
      }
      .gen-inline {
        padding: 4px 10px;
        background: none;
        border: 1px solid rgba(74, 222, 128, 0.3);
        border-radius: 3px;
        color: #4ade80;
        font-size: 11px;
        cursor: pointer;
        font-family: inherit;
      }

      /* ── STATS GRID ── */
      .stats-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 1px;
        background: #1a1a1a;
        border: 1px solid #1a1a1a;
        border-radius: 4px;
        overflow: hidden;
      }
      .stat-cell {
        background: #0d0d0d;
        padding: 12px 14px;
      }
      .sc-val {
        font-size: 22px;
        font-weight: 700;
        color: #e0e0e0;
        line-height: 1;
      }
      .sc-val.green {
        color: #4ade80;
      }
      .sc-val.amber {
        color: #fbbf24;
      }
      .sc-val.red {
        color: #f87171;
      }
      .sc-lbl {
        font-size: 10px;
        color: #4a4a4a;
        margin-top: 4px;
        text-transform: uppercase;
        letter-spacing: 1px;
      }

      /* ── MASTERY ── */
      .m-row {
        display: grid;
        grid-template-columns: 180px 1fr 50px;
        align-items: center;
        gap: 12px;
        padding: 6px 0;
        border-bottom: 1px solid #111;
        font-size: 12px;
      }
      .m-row:last-child {
        border-bottom: none;
      }
      .m-name {
        color: #8a8a8a;
      }
      .m-bar {
        height: 3px;
        background: #1a1a1a;
        border-radius: 1px;
        overflow: hidden;
      }
      .m-fill {
        height: 100%;
        border-radius: 1px;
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
      .m-pct {
        text-align: right;
        font-size: 11px;
      }
      .m-pct.hi {
        color: #4ade80;
      }
      .m-pct.mid {
        color: #fbbf24;
      }
      .m-pct.lo {
        color: #f87171;
      }

      /* ── TIP ── */
      .tip-line {
        font-size: 12px;
        color: #6a6a6a;
        line-height: 1.6;
      }
      .tip-line strong {
        color: #4ade80;
      }
    `,
  ],
  template: `
    <div class="shell">
      <!-- ICON RAIL -->
      <aside class="rail">
        <div class="logo-ico">◆</div>
        @for (n of nav.slice(0, 2); track n.id) {
          <button
            class="rail-btn"
            [class.active]="view() === n.id"
            (click)="view.set(n.id)"
            [title]="n.label"
          >
            {{ n.ico }}
          </button>
        }
        <div class="rail-divider"></div>
        @for (n of nav.slice(2, 6); track n.id) {
          <button
            class="rail-btn"
            [class.active]="view() === n.id"
            (click)="view.set(n.id)"
            [title]="n.label"
          >
            {{ n.ico }}
          </button>
        }
        <div class="rail-divider"></div>
        @for (n of nav.slice(6); track n.id) {
          <button
            class="rail-btn"
            [class.active]="view() === n.id"
            (click)="view.set(n.id)"
            [title]="n.label"
          >
            {{ n.ico }}
          </button>
        }
        <div class="rail-foot">
          <button class="rail-btn" title="Settings">⚙</button>
        </div>
      </aside>

      <!-- MAIN -->
      <div class="main">
        <div class="bar">
          <span class="bar-path">guitar-planner / <span>dashboard</span></span>
          <span class="bar-spacer"></span>
          <span class="bar-time">vie 20 jun · 16:42</span>
          <button class="bar-mode">☀</button>
        </div>

        <div class="scroll">
          <!-- Active practice -->
          <div class="banner">
            <div class="banner-dot"></div>
            <div class="banner-text">
              <strong>Técnica · Sesión 3</strong>
              <span>— en pausa · 23:15 transcurridos · 2 ejercicios pendientes</span>
            </div>
            <button class="resume-btn">▶ reanudar</button>
          </div>

          <!-- Goal -->
          <div>
            <div class="sec">Objetivo semanal</div>
            <div style="display:flex; flex-direction:column; gap:8px">
              <div class="goal-line">
                <span class="g-key">Prácticas</span>
                <div class="g-track"><div class="g-fill" style="width:60%"></div></div>
                <span class="g-val">3 / 5</span>
                <span class="g-extra">60%</span>
              </div>
              <div class="goal-line">
                <span class="g-key">Tiempo</span>
                <div class="g-track">
                  <div class="g-fill" style="width:75%;background:#fbbf24"></div>
                </div>
                <span class="g-val">2h 09m</span>
                <span class="g-extra">de 3h</span>
              </div>
              <div class="goal-line">
                <span class="g-key">Racha</span>
                <div class="days-inline">
                  <div class="d done">L</div>
                  <div class="d done">M</div>
                  <div class="d done">X</div>
                  <div class="d today">J</div>
                  <div class="d empty">V</div>
                  <div class="d empty">S</div>
                  <div class="d empty">D</div>
                </div>
                <span class="g-val">3 días 🔥</span>
              </div>
            </div>
          </div>

          <!-- Stats -->
          <div>
            <div class="sec">Esta semana</div>
            <div class="stats-grid">
              <div class="stat-cell">
                <div class="sc-val green">43m</div>
                <div class="sc-lbl">prom. sesión</div>
              </div>
              <div class="stat-cell">
                <div class="sc-val amber">4.1★</div>
                <div class="sc-lbl">valoración</div>
              </div>
              <div class="stat-cell">
                <div class="sc-val">3</div>
                <div class="sc-lbl">prácticas</div>
              </div>
              <div class="stat-cell">
                <div class="sc-val red">41%</div>
                <div class="sc-lbl">cejilla (min)</div>
              </div>
            </div>
          </div>

          <!-- Queue -->
          <div>
            <div
              style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"
            >
              <div class="sec" style="margin-bottom:0">Cola (2)</div>
              <button class="gen-inline">+ generar</button>
            </div>
            <table class="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Nombre</th>
                  <th>Duración</th>
                  <th>Ejercicios</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style="color:#4a4a4a">01</td>
                  <td>
                    <div class="t-name">Rutina demo <span class="t-tag">⚠ 18d</span></div>
                    <div class="t-meta">Normal · Técnica</div>
                  </td>
                  <td>45 min</td>
                  <td>5</td>
                  <td>
                    <button class="t-btn start">▶ iniciar</button
                    ><button class="t-btn ghost">↺</button><button class="t-btn ghost">✕</button>
                  </td>
                </tr>
                <tr>
                  <td style="color:#4a4a4a">02</td>
                  <td>
                    <div class="t-name">Sesión rápida</div>
                    <div class="t-meta">Normal · Técnica</div>
                  </td>
                  <td>15 min</td>
                  <td>2</td>
                  <td>
                    <button class="t-btn start">▶ iniciar</button
                    ><button class="t-btn ghost">↺</button><button class="t-btn ghost">✕</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Mastery -->
          <div>
            <div class="sec">Maestría</div>
            <div class="m-row">
              <div class="m-name">Escala mayor (Do)</div>
              <div class="m-bar"><div class="m-fill hi" style="width:78%"></div></div>
              <div class="m-pct hi">78%</div>
            </div>
            <div class="m-row">
              <div class="m-name">Arpegios AM7</div>
              <div class="m-bar"><div class="m-fill mid" style="width:62%"></div></div>
              <div class="m-pct mid">62%</div>
            </div>
            <div class="m-row">
              <div class="m-name">Cejilla F mayor</div>
              <div class="m-bar"><div class="m-fill lo" style="width:41%"></div></div>
              <div class="m-pct lo">41%</div>
            </div>
            <div class="m-row">
              <div class="m-name">Ligados descendentes</div>
              <div class="m-bar"><div class="m-fill mid" style="width:55%"></div></div>
              <div class="m-pct mid">55%</div>
            </div>
            <div class="m-row">
              <div class="m-name">Trémolo ppp</div>
              <div class="m-bar"><div class="m-fill mid" style="width:67%"></div></div>
              <div class="m-pct mid">67%</div>
            </div>
          </div>

          <!-- Tip -->
          <div>
            <div class="sec">Consejo · Técnica</div>
            <div class="tip-line">
              <strong>→</strong> Practica la cejilla a 60% del tempo hasta que no haya tensión en el
              antebrazo. La velocidad sin tensión siempre precede a la velocidad con tensión.
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LayoutVariantCComponent {
  view = signal('dashboard')
  nav = NAV
}
