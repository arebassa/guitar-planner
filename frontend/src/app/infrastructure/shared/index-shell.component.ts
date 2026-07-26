import { Component, EventEmitter, Input, Output, ViewEncapsulation } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'

export type IndexViewMode = 'list' | 'grid'

@Component({
  selector: 'app-index-shell',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Button, InputText, Message, Skeleton],
  encapsulation: ViewEncapsulation.None,
  styles: [
    `
      .index-shell {
        display: flex;
        min-height: calc(100vh - var(--topnav-height, 56px));
      }
      .index-shell__filters {
        width: 240px;
        flex-shrink: 0;
        padding: 24px 20px;
        position: sticky;
        top: var(--topnav-height, 56px);
        align-self: flex-start;
        height: calc(100vh - var(--topnav-height, 56px));
        overflow-y: auto;
      }
      .index-shell__main {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 20px;
        padding: 24px;
      }
      .index-shell__header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }
      .index-shell__header-text {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .index-shell__title {
        font-size: var(--text-xl);
        font-weight: 700;
        color: var(--text-color);
        margin: 0;
      }
      .index-shell__subtitle {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 0;
      }
      .index-shell__header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .index-shell__search-input {
        width: 100%;
      }
      .index-shell__skeletons {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .index-shell__clear-btn {
        display: block;
        width: 100%;
        text-align: left;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        cursor: pointer;
        margin-bottom: 16px;
        background: none;
        border: none;
        padding: 0;
        font-family: inherit;
      }
      .index-shell__clear-btn.active {
        color: var(--primary-color);
        font-weight: 600;
      }
      .index-shell .filter-chips,
      .index-shell .quality-chips,
      .index-shell .tag-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .index-shell .filter-chip,
      .index-shell .quality-chip,
      .index-shell .tag-chip {
        min-height: 28px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: var(--text-sm);
        font-weight: 500;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .index-shell .filter-chip:hover:not(.filter-chip--active),
      .index-shell .quality-chip:hover:not(.quality-chip--active),
      .index-shell .tag-chip:hover:not(.tag-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .index-shell .filter-chip--active,
      .index-shell .quality-chip--active,
      .index-shell .tag-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .index-shell .w-full {
        width: 100%;
      }
      @media (max-width: 767px) {
        .index-shell {
          flex-direction: column;
        }
        .index-shell__filters {
          width: 100%;
          position: static;
          height: auto;
          padding: 16px;
          border-bottom: 1px solid var(--surface-border);
        }
        .index-shell__main {
          padding: 16px;
        }
        .index-shell__header {
          flex-direction: column;
          gap: 12px;
        }
      }
    `,
  ],
  template: `
    <div class="index-shell">
      <aside class="index-shell__filters">
        @if (showClearFilters) {
          <div class="filter-section">
            <button
              type="button"
              class="index-shell__clear-btn"
              [class.active]="hasActiveFilters || searchQuery.length > 0"
              (click)="clearFilters.emit()"
            >
              {{ clearFiltersKey | translate }}
            </button>
          </div>
        }
        <ng-content select="[filters]" />
      </aside>

      <main class="index-shell__main">
        <div class="index-shell__header">
          <div class="index-shell__header-text">
            <h1 class="index-shell__title">{{ titleKey | translate }}</h1>
            <p class="index-shell__subtitle">{{ subtitleKey | translate }}</p>
          </div>
          <div class="index-shell__header-actions">
            @if (showViewToggle) {
              @if (viewMode === 'list') {
                <p-button
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-th-large"
                  [ariaLabel]="viewGridAriaLabelKey | translate"
                  (onClick)="viewModeChange.emit('grid')"
                />
              } @else {
                <p-button
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-list"
                  [ariaLabel]="viewListAriaLabelKey | translate"
                  (onClick)="viewModeChange.emit('list')"
                />
              }
            }
            <ng-content select="[header-actions]" />
            @if (newLabelKey) {
              <p-button
                icon="pi pi-plus"
                [label]="newLabelKey | translate"
                (onClick)="create.emit()"
              />
            }
          </div>
        </div>

        @if (showSearch) {
          <input
            pInputText
            class="index-shell__search-input"
            [placeholder]="searchPlaceholderKey | translate"
            [ngModel]="searchQuery"
            (ngModelChange)="searchQueryChange.emit($event)"
          />
        }

        @if (loading) {
          <div class="index-shell__skeletons">
            @for (_ of skeletonRowsArray; track $index) {
              <p-skeleton [height]="skeletonHeight" styleClass="w-full" />
            }
          </div>
        } @else if (!hasItems) {
          <p-message
            severity="info"
            [text]="
              (hasActiveFilters || searchQuery.length > 0 ? emptyFilteredKey : emptyKey) | translate
            "
          />
        } @else {
          <ng-content select="[index-content]" />
        }
      </main>
    </div>
  `,
})
export class IndexShellComponent {
  @Input({ required: true }) titleKey = ''
  @Input({ required: true }) subtitleKey = ''
  @Input({ required: true }) searchPlaceholderKey = ''
  @Input({ required: true }) emptyKey = ''
  @Input({ required: true }) emptyFilteredKey = ''
  @Input({ required: true }) clearFiltersKey = ''
  @Input() newLabelKey = ''
  @Input() viewMode: IndexViewMode = 'list'
  @Input() loading = false
  @Input() hasItems = false
  @Input() hasActiveFilters = false
  @Input() searchQuery = ''
  @Input() skeletonRows = 5
  @Input() skeletonHeight = '60px'
  @Input() showSearch = true
  @Input() showViewToggle = true
  @Input() showClearFilters = true
  @Input() viewGridAriaLabelKey = 'library.view_grid'
  @Input() viewListAriaLabelKey = 'library.view_list'
  @Output() readonly searchQueryChange = new EventEmitter<string>()
  @Output() readonly clearFilters = new EventEmitter<void>()
  @Output() readonly viewModeChange = new EventEmitter<IndexViewMode>()
  @Output() readonly create = new EventEmitter<void>()

  get skeletonRowsArray(): unknown[] {
    return Array.from({ length: this.skeletonRows })
  }
}
