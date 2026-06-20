// PROTOTYPE — delete when a variant is chosen
import { Component, input, OnInit } from '@angular/core'

@Component({
  selector: 'app-prototype-switcher',
  standalone: true,
  imports: [],
  styles: [
    `
      .switcher {
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: #111;
        color: #fff;
        border-radius: 999px;
        padding: 8px 16px;
        display: flex;
        align-items: center;
        gap: 12px;
        font-family: monospace;
        font-size: 13px;
        z-index: 9999;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
        user-select: none;
      }
      button {
        background: none;
        border: none;
        color: #fff;
        font-size: 18px;
        cursor: pointer;
        padding: 0 4px;
      }
      .label {
        min-width: 120px;
        text-align: center;
      }
      .dots {
        display: flex;
        gap: 6px;
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #555;
        cursor: pointer;
        transition: background 0.15s;
      }
      .dot.active {
        background: #fff;
      }
    `,
  ],
  template: `
    <div class="switcher">
      <button (click)="prev()">◀</button>
      <div class="dots">
        @for (v of variants(); track v) {
          <div class="dot" [class.active]="current() === v" (click)="go(v)" [title]="v"></div>
        }
      </div>
      <span class="label">{{ current() }} — {{ names()[current()] }}</span>
      <button (click)="next()">▶</button>
    </div>
  `,
})
export class PrototypeSwitcherComponent implements OnInit {
  readonly variants = input.required<string[]>()
  readonly names = input<Record<string, string>>({})
  readonly current = input.required<string>()

  ngOnInit(): void {
    document.addEventListener('keydown', this.onKey)
  }

  private readonly onKey = (e: KeyboardEvent) => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return
    if (e.key === 'ArrowLeft') this.prev()
    if (e.key === 'ArrowRight') this.next()
  }

  go(v: string): void {
    const p = new URLSearchParams(window.location.search)
    p.set('variant', v)
    window.history.replaceState({}, '', `${window.location.pathname}?${p}`)
    window.location.reload()
  }

  prev(): void {
    const vs = this.variants()
    const i = vs.indexOf(this.current())
    this.go(vs[(i - 1 + vs.length) % vs.length])
  }

  next(): void {
    const vs = this.variants()
    const i = vs.indexOf(this.current())
    this.go(vs[(i + 1) % vs.length])
  }
}
