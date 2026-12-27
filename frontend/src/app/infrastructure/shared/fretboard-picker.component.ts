import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { noteAt, positionKey, type FretPosition } from '../../domain/fretboard-zone'

const STRINGS = [1, 2, 3, 4, 5, 6]
const STRING_NAMES = ['E', 'B', 'G', 'D', 'A', 'E']
const SINGLE_MARKERS = [3, 5, 7, 9, 15, 17, 19, 21]

/**
 * The neck as a grid of buttons, so that keyboard, mouse and touch work alike.
 * A chosen position is told apart by its filled shape and tick, not only colour.
 */
export interface HeatCell {
  text: string
  /** false_only: picked by mistake, never asked about. */
  status: 'unpractised' | 'false_only' | 'insufficient' | 'difficulty' | 'ok'
  label: string
}

@Component({
  selector: 'app-fretboard-picker',
  standalone: true,
  imports: [TranslatePipe],
  styles: [
    `
      .toolbar[hidden] {
        display: none;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 8px;
      }
      .tool {
        padding: 4px 10px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: transparent;
        color: var(--text-color);
        cursor: pointer;
      }
      .tool[aria-pressed='true'] {
        border-color: var(--primary-color);
        border-width: 2px;
      }
      .tool:disabled {
        opacity: 0.4;
        cursor: default;
      }
      .neck {
        overflow-x: auto;
        padding-bottom: 6px;
      }
      table {
        border-collapse: collapse;
        user-select: none;
      }
      th {
        font-weight: 500;
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        padding: 0;
        min-width: 30px;
      }
      td {
        padding: 0;
        border-right: 1px solid var(--surface-border);
      }
      td.nut {
        border-right: 5px solid var(--text-color-secondary);
      }
      .head,
      .cell {
        width: 34px;
        height: 32px;
        border: 0;
        background: transparent;
        color: var(--text-color-secondary);
        font: inherit;
        font-size: 0.75rem;
      }
      .head:not(:disabled),
      .cell:not(:disabled) {
        cursor: pointer;
      }
      .cell {
        position: relative;
      }
      .cell::before {
        content: '';
        position: absolute;
        left: 0;
        right: 0;
        top: 50%;
        border-top: 1px solid var(--text-color-secondary);
        opacity: 0.4;
      }
      .dot {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        border-radius: 50%;
        border: 1px dashed transparent;
        opacity: 0.8;
      }
      .cell--on .dot {
        opacity: 1;
        background: var(--primary-color);
        color: var(--surface-ground);
        border: 2px solid var(--text-color);
        font-weight: 700;
      }
      .cell--wrong .dot {
        opacity: 1;
        border: 2px solid var(--danger-color);
        border-radius: 4px;
        color: var(--danger-color);
        font-weight: 700;
      }
      .cell--missed .dot {
        opacity: 1;
        border: 3px dotted var(--primary-color);
        color: var(--primary-color);
        font-weight: 700;
      }
      /* The map (heat) fills its panel and keeps every figure clear of the strings. */
      .neck--heat table {
        width: 100%;
      }
      .neck--heat th {
        min-width: 48px;
      }
      .neck--heat th[data-label] {
        width: 1%;
        min-width: 44px;
        white-space: nowrap;
        position: sticky;
        left: 0;
        z-index: 1;
        background: var(--p-card-background, var(--surface-card));
      }
      .neck--heat th[data-label] .head {
        width: 100%;
        height: 40px;
        opacity: 1;
        color: var(--text-color);
      }
      .neck--heat .cell {
        scroll-margin-left: 48px;
        width: 100%;
        min-width: 48px;
        height: 40px;
        padding: 0;
      }
      .neck--heat .cell::before {
        opacity: 0.3;
      }
      .cell[data-heat] .dot {
        opacity: 1;
        box-sizing: border-box;
        min-width: 42px;
        height: 28px;
        padding: 0 5px;
        border-radius: 14px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.75rem;
        font-variant-numeric: tabular-nums;
      }
      .cell[data-heat='unpractised'] .dot {
        min-width: 18px;
        height: 18px;
        padding: 0;
        border: 1px solid var(--text-color-secondary);
        font-size: 1.1rem;
        line-height: 1;
      }
      .cell[data-heat='false_only'] .dot {
        border: 2px dashed var(--danger-color);
        color: var(--danger-color);
        font-weight: 700;
      }
      .cell[data-heat='insufficient'] .dot {
        border: 2px dotted var(--text-color);
      }
      .cell[data-heat='difficulty'] .dot {
        border: 3px solid var(--danger-color);
        border-radius: 4px;
        font-weight: 700;
      }
      .cell[data-heat='ok'] .dot {
        border: 2px solid var(--success-color);
      }
      .neck-wrap {
        position: relative;
      }
      .neck-wrap--more::after {
        content: '';
        position: absolute;
        top: 0;
        bottom: 6px;
        right: 0;
        width: 36px;
        pointer-events: none;
        background: linear-gradient(to right, transparent, var(--surface-ground));
        border-right: 3px solid var(--primary-color);
      }
      .more {
        margin: 4px 0 0;
        text-align: right;
        font-size: 0.8rem;
        color: var(--primary-color);
      }
      .cell--pending .dot {
        border-color: var(--primary-color);
        opacity: 1;
      }
    `,
  ],
  template: `
    <div class="toolbar" [hidden]="bare()">
      @if (mode() === 'multiple') {
        <button type="button" class="tool" data-testid="picker-all" (click)="selectAll()">
          {{ 'fretboard_zone.select_all' | translate }}
        </button>
        <button type="button" class="tool" data-testid="picker-clear" (click)="commit(empty())">
          {{ 'fretboard_zone.clear' | translate }}
        </button>
        <button type="button" class="tool" data-testid="picker-invert" (click)="invert()">
          {{ 'fretboard_zone.invert' | translate }}
        </button>
        <button
          type="button"
          class="tool"
          data-testid="picker-undo"
          [disabled]="history().length === 0"
          (click)="undo()"
        >
          {{ 'fretboard_zone.undo' | translate }}
        </button>
        <button
          type="button"
          class="tool"
          data-testid="picker-rectangle"
          [attr.aria-pressed]="rectangleMode()"
          (click)="toggleRectangleMode()"
        >
          {{ 'fretboard_zone.rectangle' | translate }}
        </button>
      }
      <button
        type="button"
        class="tool"
        data-testid="picker-names"
        [attr.aria-pressed]="!showNames()"
        (click)="showNames.set(!showNames())"
      >
        {{ 'fretboard_zone.hide_names' | translate }}
      </button>
    </div>

    <div class="neck-wrap" [class.neck-wrap--more]="heat() && moreRight()">
      <div #neck class="neck" [class.neck--heat]="heat()" (scroll)="measure()">
        <table role="grid" [attr.aria-label]="'fretboard_zone.neck' | translate">
          <tr>
            <th data-label></th>
            @for (fret of frets(); track fret) {
              <th scope="col">
                <button
                  type="button"
                  class="head"
                  [disabled]="mode() !== 'multiple'"
                  [attr.data-fret-head]="fret"
                  [attr.aria-label]="('fretboard_zone.fret' | translate) + ' ' + fret"
                  (click)="toggleLine(column(fret))"
                >
                  {{ fret }}<br />{{ marker(fret) }}
                </button>
              </th>
            }
          </tr>
          @for (string of strings; track string) {
            <tr>
              <th scope="row" data-label>
                <button
                  type="button"
                  class="head"
                  [disabled]="mode() !== 'multiple'"
                  [attr.data-string-head]="string"
                  [attr.aria-label]="('fretboard_zone.string' | translate) + ' ' + string"
                  (click)="toggleLine(row(string))"
                >
                  {{ string }} {{ stringName(string) }}
                </button>
              </th>
              @for (fret of frets(); track fret) {
                <td [class.nut]="fret === 0">
                  <button
                    type="button"
                    class="cell"
                    [class.cell--on]="isOn(string, fret)"
                    [class.cell--pending]="isPending(string, fret)"
                    [class.cell--wrong]="isWrong(string, fret)"
                    [class.cell--missed]="isMissed(string, fret)"
                    [attr.data-heat]="heatAt(string, fret)?.status ?? null"
                    [attr.title]="heatAt(string, fret)?.label ?? null"
                    [disabled]="isDisabled(string)"
                    [tabindex]="isTabStop(string, fret) ? 0 : -1"
                    [attr.data-position]="string + ':' + fret"
                    [attr.aria-pressed]="isOn(string, fret)"
                    [attr.aria-label]="
                      ('fretboard_zone.string' | translate) +
                      ' ' +
                      string +
                      ', ' +
                      ('fretboard_zone.fret' | translate) +
                      ' ' +
                      fret +
                      (namesShown() ? ', ' + note(string, fret) : '') +
                      (heatAt(string, fret) ? ': ' + heatAt(string, fret)!.label : '')
                    "
                    (click)="onCell({ string, fret }, $event)"
                    (keydown)="onKey({ string, fret }, $event)"
                    (pointerdown)="onPointerDown({ string, fret }, $event)"
                    (pointerenter)="onPointerEnter({ string, fret })"
                  >
                    <span class="dot">{{ symbol(string, fret) }}</span>
                  </button>
                </td>
              }
            </tr>
          }
        </table>
      </div>
    </div>
    @if (heat() && moreRight()) {
      <p class="more" data-testid="picker-more">
        {{ 'fretboard_zone.more_frets' | translate }}
      </p>
    }
  `,
})
export class FretboardPickerComponent {
  readonly positions = input<FretPosition[]>([])
  readonly mode = input<'readonly' | 'single' | 'multiple'>('multiple')
  readonly firstFret = input(0)
  readonly lastFret = input(12)
  /** For answering: no tools and no note names, which would give the answer away. */
  readonly bare = input(false)
  /** The only string that can be chosen, or null for all. */
  readonly onlyString = input<number | null>(null)
  readonly wrong = input<FretPosition[]>([])
  /** A figure and a state per position ("3:7"), which replace names and marks. */
  readonly heat = input<Map<string, HeatCell> | null>(null)
  /** Right positions that were not chosen, shown once corrected. */
  readonly missed = input<FretPosition[]>([])
  readonly positionsChange = output<FretPosition[]>()

  readonly strings = STRINGS
  readonly showNames = signal(true)
  readonly rectangleMode = signal(false)
  readonly history = signal<Set<string>[]>([])
  readonly focus = signal<FretPosition>({ string: 1, fret: 0 })
  /** First corner of a rectangle waiting for its opposite one. */
  private readonly anchor = signal<FretPosition | null>(null)
  private readonly drag = signal<{
    from: FretPosition
    to: FretPosition
  } | null>(null)
  private swallowClick = false

  /** Whether the neck goes on past the right edge of what is shown. */
  readonly moreRight = signal(false)
  private readonly neck = viewChild.required<ElementRef<HTMLElement>>('neck')

  constructor() {
    const destroyRef = inject(DestroyRef)
    afterNextRender(() => {
      // Absent in jsdom, where nothing has a size anyway.
      if (typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(() => this.measure())
      const element = this.neck().nativeElement
      observer.observe(element)
      observer.observe(element.querySelector('table')!)
      destroyRef.onDestroy(() => observer.disconnect())
    })
  }

  measure(): void {
    const { scrollLeft, clientWidth, scrollWidth } = this.neck().nativeElement
    this.moreRight.set(scrollLeft + clientWidth < scrollWidth - 1)
  }

  readonly frets = computed(() =>
    Array.from({ length: this.lastFret() - this.firstFret() + 1 }, (_, i) => this.firstFret() + i),
  )
  private readonly selected = computed(() => new Set(this.positions().map(positionKey)))

  namesShown(): boolean {
    return this.showNames() && !this.bare()
  }

  isTabStop(string: number, fret: number): boolean {
    const focus = this.focus()
    const frets = this.frets()
    const stop = {
      string: this.onlyString() ?? focus.string,
      fret: frets.includes(focus.fret) ? focus.fret : frets[0],
    }
    return stop.string === string && stop.fret === fret
  }

  isDisabled(string: number): boolean {
    if (this.mode() === 'readonly') return true
    return this.onlyString() !== null && this.onlyString() !== string
  }

  isWrong(string: number, fret: number): boolean {
    return this.wrong().some((p) => p.string === string && p.fret === fret)
  }

  isMissed(string: number, fret: number): boolean {
    return this.missed().some((p) => p.string === string && p.fret === fret)
  }

  heatAt(string: number, fret: number): HeatCell | undefined {
    return this.heat()?.get(positionKey({ string, fret }))
  }

  symbol(string: number, fret: number): string {
    const heat = this.heatAt(string, fret)
    if (heat) return heat.text
    if (this.isMissed(string, fret)) return '!'
    if (this.isWrong(string, fret)) return '✗'
    if (this.namesShown()) return this.note(string, fret)
    return this.isOn(string, fret) ? '✓' : ''
  }

  note(string: number, fret: number): string {
    return noteAt({ string, fret })
  }

  stringName(string: number): string {
    return STRING_NAMES[string - 1]!
  }

  marker(fret: number): string {
    if (fret === 12) return '••'
    return SINGLE_MARKERS.includes(fret) ? '•' : ''
  }

  isOn(string: number, fret: number): boolean {
    return this.selected().has(positionKey({ string, fret }))
  }

  isPending(string: number, fret: number): boolean {
    const drag = this.drag()
    const corners = drag ?? (this.anchor() && { from: this.anchor()!, to: this.anchor()! })
    if (!corners) return false
    return this.rectangle(corners.from, corners.to).has(positionKey({ string, fret }))
  }

  empty(): Set<string> {
    return new Set()
  }

  row(string: number): Set<string> {
    return new Set(this.frets().map((fret) => positionKey({ string, fret })))
  }

  column(fret: number): Set<string> {
    return new Set(STRINGS.map((string) => positionKey({ string, fret })))
  }

  selectAll(): void {
    this.commit(this.all())
  }

  invert(): void {
    this.commit(new Set([...this.all()].filter((key) => !this.selected().has(key))))
  }

  /** A whole string or fret: added, or removed when it was already complete. */
  toggleLine(line: Set<string>): void {
    this.apply(
      line,
      [...line].every((key) => this.selected().has(key)),
    )
  }

  undo(): void {
    const previous = this.history().at(-1)
    if (!previous) return
    this.history.update((h) => h.slice(0, -1))
    this.emit(previous)
  }

  toggleRectangleMode(): void {
    this.rectangleMode.update((on) => !on)
    this.anchor.set(null)
  }

  commit(next: Set<string>): void {
    this.history.update((h) => [...h.slice(-49), this.selected()])
    this.emit(next)
  }

  onCell(cell: FretPosition, event: MouseEvent): void {
    const previous = this.focus()
    this.focus.set(cell)
    if (this.swallowClick) {
      this.swallowClick = false
      return
    }
    if (this.mode() === 'single') {
      this.positionsChange.emit([cell])
      return
    }
    if (event.shiftKey) return this.applyRectangle(previous, cell)
    if (this.rectangleMode()) {
      const from = this.anchor()
      this.anchor.set(from ? null : cell)
      if (from) this.applyRectangle(from, cell)
      return
    }
    this.apply(new Set([positionKey(cell)]), this.selected().has(positionKey(cell)))
  }

  /** Mouse only: a finger dragging scrolls the neck (use "rectangle" instead). */
  onPointerDown(cell: FretPosition, event: PointerEvent): void {
    this.swallowClick = false
    if (this.mode() !== 'multiple' || event.pointerType !== 'mouse' || event.shiftKey) return
    this.drag.set({ from: cell, to: cell })
  }

  onPointerEnter(cell: FretPosition): void {
    const drag = this.drag()
    if (drag) this.drag.set({ from: drag.from, to: cell })
  }

  @HostListener('document:pointerup')
  onPointerUp(): void {
    const drag = this.drag()
    if (!drag) return
    this.drag.set(null)
    if (positionKey(drag.from) === positionKey(drag.to)) return
    this.swallowClick = true
    this.applyRectangle(drag.from, drag.to)
  }

  onKey(cell: FretPosition, event: KeyboardEvent): void {
    const step: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    }
    // A drag released elsewhere gets no click of its own: the next key press must count.
    this.swallowClick = false
    const move = step[event.key]
    if (!move) return
    event.preventDefault()
    const next = {
      string: Math.min(6, Math.max(1, cell.string + move[0])),
      fret: Math.min(this.lastFret(), Math.max(this.firstFret(), cell.fret + move[1])),
    }
    this.focus.set(next)
    const grid = (event.target as HTMLElement).closest('table')
    grid?.querySelector<HTMLElement>(`[data-position="${positionKey(next)}"]`)?.focus()
  }

  private applyRectangle(from: FretPosition, to: FretPosition): void {
    // The first corner says what the rectangle does: it adds unless it was already chosen.
    this.apply(this.rectangle(from, to), this.selected().has(positionKey(from)))
  }

  private rectangle(a: FretPosition, b: FretPosition): Set<string> {
    const within = (value: number, x: number, y: number) =>
      value >= Math.min(x, y) && value <= Math.max(x, y)
    return new Set(
      [...this.all()].filter((key) => {
        const [string, fret] = key.split(':').map(Number) as [number, number]
        return within(string, a.string, b.string) && within(fret, a.fret, b.fret)
      }),
    )
  }

  private apply(keys: Set<string>, remove: boolean): void {
    const next = new Set(this.selected())
    for (const key of keys) {
      if (remove) next.delete(key)
      else next.add(key)
    }
    this.commit(next)
  }

  private all(): Set<string> {
    return new Set(STRINGS.flatMap((string) => [...this.row(string)]))
  }

  private emit(keys: Set<string>): void {
    this.positionsChange.emit(
      [...keys]
        .map((key) => {
          const [string, fret] = key.split(':').map(Number) as [number, number]
          return { string, fret }
        })
        .sort((a, b) => a.string - b.string || a.fret - b.fret),
    )
  }
}
