import { Component, input, output } from '@angular/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Tooltip } from 'primeng/tooltip'
import { CardAction, MetaChip, TitleIcon } from './card.model'

/**
 * Self-contained grid-mode card, shared across /library/* and
 * exercises-page (not specific to either) — owns the container (border,
 * fixed height, hover), fixed name/meta typography, and the actions row.
 * Every visual property comes from typed inputs — no ng-content
 * anywhere.
 *
 * Every card is the same fixed height regardless of how much content a
 * page projects. On desktop, the actions row is an absolutely-positioned
 * overlay (hidden until hover) rather than a normal-flow footer —
 * reserving no space of its own means the content area gets the card's
 * full height to work with, which is what actually makes uniform sizing
 * possible without clipping richer cards (e.g. a description + tags). On
 * mobile, actions are always visible (no :hover on touch) and sit back in
 * normal flow as a real footer, so the card grows a bit taller there to
 * still fit both without clipping. See ADR-0059, ADR-0060, ADR-0061 and
 * specs/ui/grid-card.spec.md.
 */
@Component({
  selector: 'app-grid-card',
  standalone: true,
  imports: [Button, Tag, Tooltip],
  styles: [
    `
      .grid-card {
        display: flex;
        flex-direction: column;
        position: relative;
        height: 160px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius, 6px);
        background: var(--surface-card);
        cursor: pointer;
        overflow: hidden;
        transition:
          border-color 0.15s,
          opacity 0.15s;
      }

      .grid-card:hover {
        border-color: var(--primary-color);
      }

      .grid-card.dimmed {
        opacity: 0.55;
      }

      .grid-card__content {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 16px 16px 8px;
        overflow: hidden;
      }

      .grid-card__title-row {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }

      .grid-card__name {
        font-size: var(--text-lg);
        font-weight: 700;
        color: var(--primary-color);
        line-height: 1.2;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .grid-card__title-icon {
        font-size: 13px;
        flex-shrink: 0;
      }

      .grid-card__description {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .grid-card__meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }

      .grid-card__meta-text {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
      }

      .grid-card__actions {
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

      .grid-card:hover .grid-card__actions {
        opacity: 1;
      }

      @media (max-width: 767px) {
        .grid-card {
          height: 200px;
        }

        .grid-card__actions {
          position: static;
          flex-shrink: 0;
          opacity: 1;
        }
      }
    `,
  ],
  template: `
    <div class="grid-card" [class.dimmed]="dimmed()" (click)="cardClick.emit()">
      <div class="grid-card__content">
        <div class="grid-card__title-row">
          <span class="grid-card__name">{{ title() }}</span>
          @if (titleIcon(); as icon) {
            <i
              class="grid-card__title-icon"
              [class]="icon.icon"
              [style.color]="icon.color ?? null"
            ></i>
          }
        </div>

        @if (description()) {
          <span class="grid-card__description">{{ description() }}</span>
        }

        @if (metaChips().length > 0) {
          <div class="grid-card__meta">
            @for (chip of metaChips(); track $index) {
              @if (chip.severity) {
                <p-tag [value]="chip.label" [severity]="chip.severity" />
              } @else {
                <span class="grid-card__meta-text">{{ chip.label }}</span>
              }
            }
          </div>
        }
      </div>

      <div class="grid-card__actions" (click)="$event.stopPropagation()">
        @for (action of actions(); track $index) {
          <p-button
            [text]="true"
            [severity]="action.severity ?? 'secondary'"
            [icon]="action.icon"
            [ariaLabel]="action.ariaLabel"
            [disabled]="action.disabled ?? false"
            [pTooltip]="action.tooltip ?? undefined"
            (onClick)="action.onClick()"
          />
        }
      </div>
    </div>
  `,
})
export class GridCardComponent {
  readonly title = input.required<string>()
  readonly titleIcon = input<TitleIcon | null>(null)
  readonly description = input<string | null>(null)
  readonly metaChips = input<MetaChip[]>([])
  readonly actions = input<CardAction[]>([])
  readonly dimmed = input<boolean>(false)
  readonly cardClick = output<void>()
}
