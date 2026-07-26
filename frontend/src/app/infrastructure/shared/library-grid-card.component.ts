import { Component, input, output } from '@angular/core'

/**
 * Self-contained grid-mode card for /library/* pages — owns the container
 * (border, fixed height, hover), fixed name/meta typography, and the actions
 * row. Title/meta are typed inputs rather than projected content because
 * Angular's view encapsulation doesn't reliably apply this component's own
 * CSS to content projected in from a parent. Badges/tags/descriptions stay
 * page-specific, projected via [badges] — they vary in structure, not just
 * text.
 *
 * Every card is the same fixed height regardless of how much content a page
 * projects. On desktop, the actions row is an absolutely-positioned overlay
 * (hidden until hover) rather than a normal-flow footer — reserving no space
 * of its own means the content area gets the card's full height to work
 * with, which is what actually makes uniform sizing possible without
 * clipping richer cards (e.g. a description + tags). On mobile, actions are
 * always visible (no :hover on touch) and sit back in normal flow as a real
 * footer, so the card grows a bit taller there to still fit both without
 * clipping. See ADR-0059 and specs/ui/library-grid-card.spec.md.
 */
@Component({
  selector: 'app-library-grid-card',
  standalone: true,
  styles: [
    `
      .library-grid-card {
        display: flex;
        flex-direction: column;
        position: relative;
        height: 160px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius, 6px);
        background: var(--surface-card);
        cursor: pointer;
        overflow: hidden;
        transition: border-color 0.15s;
      }

      .library-grid-card:hover {
        border-color: var(--primary-color);
      }

      .library-grid-card__content {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 16px 16px 8px;
        overflow: hidden;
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
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        gap: 2px;
        padding: 8px 16px;
        background: var(--surface-card);
        border-top: 1px solid var(--surface-border);
        opacity: 0;
        transition: opacity 0.15s;
      }

      .library-grid-card:hover .library-grid-card__actions {
        opacity: 1;
      }

      @media (max-width: 767px) {
        .library-grid-card {
          height: 200px;
        }

        .library-grid-card__actions {
          position: static;
          flex-shrink: 0;
          opacity: 1;
        }
      }
    `,
  ],
  template: `
    <div class="library-grid-card" (click)="cardClick.emit()">
      <div class="library-grid-card__content">
        <span class="library-grid-card__name">{{ title() }}</span>

        @for (line of metaLines(); track $index) {
          <span class="library-grid-card__meta">{{ line }}</span>
        }

        <ng-content select="[badges]" />
      </div>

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
