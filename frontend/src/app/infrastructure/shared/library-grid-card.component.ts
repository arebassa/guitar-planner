import { Component, input, output } from '@angular/core'

/**
 * Self-contained grid-mode card for /library/* pages — owns the container
 * (border, padding, hover), fixed name/meta typography, and the actions row
 * (hover-hidden on desktop, always visible on mobile, single stopPropagation
 * for the whole actions block). Title/meta are typed inputs rather than
 * projected content because Angular's view encapsulation doesn't reliably
 * apply this component's own CSS to content projected in from a parent.
 * Badges/tags/descriptions stay page-specific, projected via [badges] — they
 * vary in structure, not just text. See ADR-0059 and
 * specs/ui/library-grid-card.spec.md.
 */
@Component({
  selector: 'app-library-grid-card',
  standalone: true,
  styles: [
    `
      .library-grid-card {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-height: 120px;
        padding: 16px 16px 8px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius, 6px);
        background: var(--surface-card);
        cursor: pointer;
        transition: border-color 0.15s;
      }

      .library-grid-card:hover {
        border-color: var(--primary-color);
      }

      .library-grid-card__name {
        font-size: var(--text-lg);
        font-weight: 700;
        color: var(--primary-color);
        line-height: 1.2;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .library-grid-card__meta {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
      }

      .library-grid-card__actions {
        display: flex;
        gap: 2px;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--surface-border);
        opacity: 0;
        transition: opacity 0.15s;
      }

      .library-grid-card:hover .library-grid-card__actions {
        opacity: 1;
      }

      @media (max-width: 767px) {
        .library-grid-card__actions {
          opacity: 1;
        }
      }
    `,
  ],
  template: `
    <div class="library-grid-card" (click)="cardClick.emit()">
      <span class="library-grid-card__name">{{ title() }}</span>

      @for (line of metaLines(); track $index) {
        <span class="library-grid-card__meta">{{ line }}</span>
      }

      <ng-content select="[badges]" />

      <div class="library-grid-card__actions" (click)="$event.stopPropagation()">
        <ng-content select="[actions]" />
      </div>
    </div>
  `,
})
export class LibraryGridCardComponent {
  readonly title = input.required<string>()
  readonly metaLines = input<string[]>([])
  readonly cardClick = output<void>()
}
